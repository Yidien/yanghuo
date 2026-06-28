import { create } from 'zustand';
import type { Spark, SparkType, SparkStatus, SparkRelation, RelationType, SearchResult, ContentCard } from '../types';
import { getDb, generateId, now } from '../db/client';
import { sparks, sparkRelations, contentCards } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import { CapacitorSQLite } from '@capacitor-community/sqlite';
import { generateEmbeddingForSpark, isEmbeddingAvailable } from '../services/embedding';
import { hybridSearch } from '../services/semanticSearch';

interface SparkState {
  sparks: Spark[];
  currentSpark: Spark | null;
  loading: boolean;
  filter: { type?: SparkType; status?: SparkStatus };
  relations: SparkRelation[];
  searchQuery: string;
  searchResults: Spark[];

  loadSparks: () => Promise<void>;
  addSpark: (title: string, type: SparkType) => Promise<Spark>;
  selectSpark: (id: string) => void;
  updateSpark: (id: string, data: Partial<Spark>) => Promise<void>;
  deleteSpark: (id: string) => Promise<void>;
  setFilter: (filter: Partial<SparkState['filter']>) => void;
  getFilteredSparks: () => Spark[];

  // Relations
  loadRelations: () => Promise<void>;
  addRelation: (fromSparkId: string, toSparkId: string, relationType: RelationType) => Promise<void>;
  removeRelation: (id: string) => Promise<void>;
  getRelationsForSpark: (sparkId: string) => SparkRelation[];

  // Search
  setSearchQuery: (query: string) => void;
  searchSparks: (query: string) => Promise<void>;
  clearSearch: () => void;

  // Import (upsert sparks + relations by id)
  importSparks: (sparksToImport: Spark[], relationsToImport: SparkRelation[]) => Promise<{ sparksCount: number; relationsCount: number }>;

  // Content cards from search results (Phase P0-1)
  addSearchResults: (sparkId: string, results: SearchResult[]) => Promise<number>;

  // Status auto-promotion (Phase P0-2)
  updateSparkStatus: (sparkId: string, allowDemote?: boolean) => Promise<void>;

  // Content cards accessor
  loadContentCards: (sparkId: string) => Promise<ContentCard[]>;
}

async function syncSparkFTS(spark: { id: string; title: string; tags: string[] }, action: 'insert' | 'delete') {
  try {
    if (action === 'insert') {
      // Delete first (ignore failure if not exists), then insert — idempotent
      await CapacitorSQLite.run({
        database: 'yanghuo',
        statement: 'DELETE FROM sparks_fts WHERE rowid = (SELECT rowid FROM sparks WHERE id = ?)',
        values: [spark.id],
      });
      await CapacitorSQLite.run({
        database: 'yanghuo',
        statement: 'INSERT INTO sparks_fts(rowid, title, tags) VALUES ((SELECT rowid FROM sparks WHERE id = ?), ?, ?)',
        values: [spark.id, spark.title, spark.tags.join(' ')],
      });
    } else {
      await CapacitorSQLite.run({
        database: 'yanghuo',
        statement: 'DELETE FROM sparks_fts WHERE rowid = (SELECT rowid FROM sparks WHERE id = ?)',
        values: [spark.id],
      });
    }
  } catch (e) {
    console.warn('FTS sync failed (non-critical):', e);
  }
}

async function generateAndStoreEmbedding(sparkId: string, title: string, tags: string[]): Promise<void> {
  if (!isEmbeddingAvailable()) return;
  const result = await generateEmbeddingForSpark(title, tags);
  if (!result || result.vector.length === 0) return;
  try {
    const db = getDb();
    await db.update(sparks).set({ embedding: result.vector, embeddingProvider: result.provider } as any).where(eq(sparks.id, sparkId));
    set({
      sparks: get().sparks.map(s => s.id === sparkId ? { ...s, embedding: result.vector, embeddingProvider: result.provider } : s),
      currentSpark: get().currentSpark?.id === sparkId
        ? { ...get().currentSpark!, embedding: result.vector, embeddingProvider: result.provider }
        : get().currentSpark,
    });
  } catch (e) {
    console.warn('Failed to store embedding (non-critical):', e);
  }
}

export const useSparkStore = create<SparkState>((set, get) => ({
  sparks: [],
  currentSpark: null,
  loading: false,
  filter: {},
  relations: [],
  searchQuery: '',
  searchResults: [],

  loadSparks: async () => {
    set({ loading: true });
    try {
      const db = getDb();
      const allRows = await db.select().from(sparks).orderBy(desc(sparks.createdAt));

      // Purge sparks deleted > 30 days ago
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const expiredIds: string[] = [];
      const activeSparks: Spark[] = [];

      for (const row of allRows) {
        const spark = row as Spark;
        if (spark.deletedAt && spark.deletedAt < thirtyDaysAgo) {
          expiredIds.push(spark.id);
        } else if (!spark.deletedAt) {
          activeSparks.push(spark);
        }
      }

      // Clean up expired sparks from DB
      if (expiredIds.length > 0) {
        try {
          for (const id of expiredIds) {
            await db.delete(sparks).where(eq(sparks.id, id));
            syncSparkFTS({ id, title: '', tags: [] }, 'delete');
          }
        } catch (e) {
          console.error('Failed to purge expired sparks:', e);
        }
      }

      set({ sparks: activeSparks, loading: false });
    } catch (e) {
      console.error('Failed to load sparks:', e);
      set({ loading: false });
    }
  },

  addSpark: async (title, type) => {
    const spark: Spark = {
      id: generateId(),
      title,
      type,
      status: 'ember',
      tags: [],
      related: [],
      embedding: [],
      createdAt: now(),
      updatedAt: now(),
    };
    try {
      const db = getDb();
      await db.insert(sparks).values(spark);
      set({ sparks: [spark, ...get().sparks] });
      syncSparkFTS(spark, 'insert');
      generateAndStoreEmbedding(spark.id, spark.title, spark.tags).catch(e =>
        console.warn('Embedding generation failed (non-critical):', e)
      );
    } catch (e) {
      console.error('Failed to save spark:', e);
      set({ sparks: [spark, ...get().sparks] });
    }
    return spark;
  },

  selectSpark: (id) => {
    const spark = get().sparks.find(s => s.id === id) || null;
    set({ currentSpark: spark });
  },

  updateSpark: async (id, data) => {
    const updated = { ...data, updatedAt: now() };
    const current = get().sparks.find(s => s.id === id);
    set({
      sparks: get().sparks.map(s =>
        s.id === id ? { ...s, ...updated } : s
      ),
      currentSpark: get().currentSpark?.id === id
        ? { ...get().currentSpark!, ...updated }
        : get().currentSpark,
    });
    try {
      const db = getDb();
      await db.update(sparks).set(updated).where(eq(sparks.id, id));
      if (current && (updated.title || updated.tags)) {
        syncSparkFTS({ id, title: updated.title || current.title, tags: updated.tags || current.tags }, 'delete');
        syncSparkFTS({ id, title: updated.title || current.title, tags: updated.tags || current.tags }, 'insert');
        const newTitle = updated.title ?? current.title;
        const newTags = updated.tags ?? current.tags;
        generateAndStoreEmbedding(id, newTitle, newTags).catch(e =>
          console.warn('Embedding regeneration failed (non-critical):', e)
        );
      }
    } catch (e) {
      console.error('Failed to update spark:', e);
    }
  },

  deleteSpark: async (id) => {
    const deletedAt = now();
    set({
      sparks: get().sparks.filter(s => s.id !== id),
      currentSpark: get().currentSpark?.id === id ? null : get().currentSpark,
      relations: get().relations.filter(r => r.fromSparkId !== id && r.toSparkId !== id),
    });
    try {
      const db = getDb();
      await db.update(sparks).set({ deletedAt, updatedAt: now() } as any).where(eq(sparks.id, id));
    } catch (e) {
      console.error('Failed to soft-delete spark:', e);
    }
  },

  setFilter: (filter) => set({ filter: { ...get().filter, ...filter } }),

  getFilteredSparks: () => {
    const { sparks, filter, searchQuery } = get();
    let result = sparks;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(s =>
        s.title.toLowerCase().includes(q) ||
        s.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    if (filter.type && filter.type !== undefined) {
      result = result.filter(s => s.type === filter.type);
    }
    if (filter.status && filter.status !== undefined) {
      result = result.filter(s => s.status === filter.status);
    }

    return result;
  },

  // Relations
  loadRelations: async () => {
    try {
      const db = getDb();
      const rows = await db.select().from(sparkRelations).orderBy(desc(sparkRelations.createdAt));
      set({ relations: rows as SparkRelation[] });
    } catch (e) {
      console.error('Failed to load relations:', e);
    }
  },

  addRelation: async (fromSparkId, toSparkId, relationType) => {
    const relation: SparkRelation = {
      id: generateId(),
      fromSparkId,
      toSparkId,
      relationType,
      createdAt: now(),
    };
    try {
      const db = getDb();
      await db.insert(sparkRelations).values(relation);
      set({ relations: [relation, ...get().relations] });
    } catch (e) {
      console.error('Failed to save relation:', e);
      set({ relations: [relation, ...get().relations] });
    }
    // Trigger status promotion for both sparks
    get().updateSparkStatus(fromSparkId);
    get().updateSparkStatus(toSparkId);
  },

  removeRelation: async (id) => {
    const rel = get().relations.find(r => r.id === id);
    set({ relations: get().relations.filter(r => r.id !== id) });
    try {
      const db = getDb();
      await db.delete(sparkRelations).where(eq(sparkRelations.id, id));
    } catch (e) {
      console.error('Failed to remove relation:', e);
    }
    // Recompute status for both endpoints (allow demote — relation removed may drop bonfire)
    if (rel) {
      get().updateSparkStatus(rel.fromSparkId, true);
      get().updateSparkStatus(rel.toSparkId, true);
    }
  },

  getRelationsForSpark: (sparkId) => {
    return get().relations.filter(
      r => r.fromSparkId === sparkId || r.toSparkId === sparkId
    );
  },

  // Search
  setSearchQuery: (query) => {
    set({ searchQuery: query });
  },

  searchSparks: async (query) => {
    if (!query.trim()) {
      set({ searchResults: [], searchQuery: '' });
      return;
    }
    set({ searchQuery: query, loading: true });

    try {
      const results = await hybridSearch(query, get().sparks);
      if (results.length > 0) {
        set({ searchResults: results, loading: false });
        return;
      }
    } catch (e) {
      console.warn('Hybrid search failed, falling back to local filter:', e);
    }

    // Fallback to local filter
    const q = query.toLowerCase();
    const results = get().sparks.filter(s =>
      s.title.toLowerCase().includes(q) ||
      s.tags.some(t => t.toLowerCase().includes(q))
    );
    set({ searchResults: results, loading: false });
  },

  clearSearch: () => {
    set({ searchQuery: '', searchResults: [] });
  },

  importSparks: async (sparksToImport, relationsToImport) => {
    const db = getDb();
    let sparksCount = 0;
    let relationsCount = 0;

    for (const spark of sparksToImport) {
      try {
        await db.insert(sparks).values(spark).onConflictDoUpdate({
          target: sparks.id,
          set: {
            title: spark.title,
            type: spark.type,
            status: spark.status,
            tags: spark.tags,
            related: spark.related,
            updatedAt: now(),
          },
        });
        sparksCount++;
        syncSparkFTS(spark, 'delete');
        syncSparkFTS(spark, 'insert');
      } catch (e) {
        console.error('Failed to import spark:', e);
      }
    }

    for (const rel of relationsToImport) {
      try {
        await db.insert(sparkRelations).values(rel).onConflictDoUpdate({
          target: sparkRelations.id,
          set: {
            fromSparkId: rel.fromSparkId,
            toSparkId: rel.toSparkId,
            relationType: rel.relationType,
          },
        });
        relationsCount++;
      } catch (e) {
        console.error('Failed to import relation:', e);
      }
    }

    await get().loadSparks();
    await get().loadRelations();
    return { sparksCount, relationsCount };
  },

  addSearchResults: async (sparkId, results) => {
    if (results.length === 0) return 0;
    try {
      const db = getDb();
      // Query existing sourceUrls for this spark to dedupe
      const existing = await db.select({ url: contentCards.sourceUrl })
        .from(contentCards)
        .where(eq(contentCards.sparkId, sparkId));
      const existingUrls = new Set(existing.map(r => r.url).filter(Boolean));

      let inserted = 0;
      for (const r of results) {
        if (!r.url || existingUrls.has(r.url)) continue;
        const card = {
          id: generateId(),
          sparkId,
          title: r.title.slice(0, 200) || '未命名资料',
          summary: r.snippet.slice(0, 500),
          content: r.snippet,
          sourceType: r.source,
          sourceUrl: r.url,
          depthLevel: undefined,
          createdAt: now(),
        };
        try {
          await db.insert(contentCards).values(card as any);
          existingUrls.add(r.url);
          inserted++;
        } catch (e) {
          console.warn('Failed to insert search result card:', e);
        }
      }
      if (inserted > 0) {
        await get().updateSparkStatus(sparkId);
      }
      return inserted;
    } catch (e) {
      console.error('addSearchResults failed:', e);
      return 0;
    }
  },

  updateSparkStatus: async (sparkId, allowDemote = false) => {
    try {
      const db = getDb();
      const cards = await db.select().from(contentCards).where(eq(contentCards.sparkId, sparkId));
      const cardCount = cards.length;
      const relCount = get().relations.filter(
        r => r.fromSparkId === sparkId || r.toSparkId === sparkId
      ).length;

      let newStatus: SparkStatus = 'ember';
      if (cardCount >= 5 && relCount >= 1) {
        newStatus = 'bonfire';
      } else if (cardCount >= 1 || relCount >= 1) {
        newStatus = 'small_fire';
      }

      const current = get().sparks.find(s => s.id === sparkId);
      if (!current) return;

      const STATUS_ORDER: Record<SparkStatus, number> = { ember: 0, small_fire: 1, bonfire: 2 };
      // Promote freely; demote only when explicitly allowed (e.g. after deletion)
      if (!allowDemote && STATUS_ORDER[newStatus] <= STATUS_ORDER[current.status]) return;
      if (allowDemote && newStatus === current.status) return;

      await get().updateSpark(sparkId, { status: newStatus });
    } catch (e) {
      console.warn('updateSparkStatus failed (non-critical):', e);
    }
  },

  loadContentCards: async (sparkId) => {
    try {
      const db = getDb();
      const rows = await db.select().from(contentCards)
        .where(eq(contentCards.sparkId, sparkId));
      return rows as ContentCard[];
    } catch (e) {
      console.error('loadContentCards failed:', e);
      return [];
    }
  },
}));