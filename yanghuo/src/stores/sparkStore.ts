import { create } from 'zustand';
import type { Spark, SparkType, SparkStatus, SparkRelation, RelationType, SearchResult, ContentCard } from '../types';
import { executeSQL, querySQL, generateId, now } from '../db/client';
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

  // Import
  importSparks: (sparksToImport: Spark[], relationsToImport: SparkRelation[]) => Promise<{ sparksCount: number; relationsCount: number }>;

  // Content cards from search results
  addSearchResults: (sparkId: string, results: SearchResult[]) => Promise<number>;

  // Status auto-promotion
  updateSparkStatus: (sparkId: string, allowDemote?: boolean) => Promise<void>;

  // Content cards accessor
  loadContentCards: (sparkId: string) => Promise<ContentCard[]>;
  deleteContentCard: (cardId: string, sparkId: string) => Promise<void>;
}

function rowToSpark(row: any): Spark {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    status: row.status,
    tags: JSON.parse(row.tags || '[]'),
    related: JSON.parse(row.related || '[]'),
    embedding: JSON.parse(row.embedding || '[]'),
    embeddingProvider: row.embedding_provider || undefined,
    deletedAt: row.deleted_at || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToRelation(row: any): SparkRelation {
  return {
    id: row.id,
    fromSparkId: row.from_spark_id,
    toSparkId: row.to_spark_id,
    relationType: row.relation_type,
    createdAt: row.created_at,
  };
}

function rowToContentCard(row: any): ContentCard {
  return {
    id: row.id,
    sparkId: row.spark_id,
    title: row.title,
    summary: row.summary || '',
    content: row.content,
    sourceType: row.source_type,
    sourceUrl: row.source_url,
    depthLevel: row.depth_level || undefined,
    createdAt: row.created_at,
  };
}

async function syncSparkFTS(spark: { id: string; title: string; tags: string[] }, action: 'insert' | 'delete') {
  try {
    if (action === 'insert') {
      await executeSQL('DELETE FROM sparks_fts WHERE rowid = (SELECT rowid FROM sparks WHERE id = ?)', [spark.id]);
      await executeSQL(
        'INSERT INTO sparks_fts(rowid, title, tags) VALUES ((SELECT rowid FROM sparks WHERE id = ?), ?, ?)',
        [spark.id, spark.title, spark.tags.join(' ')]
      );
    } else {
      await executeSQL('DELETE FROM sparks_fts WHERE rowid = (SELECT rowid FROM sparks WHERE id = ?)', [spark.id]);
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
    await executeSQL(
      'UPDATE sparks SET embedding = ?, embedding_provider = ? WHERE id = ?',
      [JSON.stringify(result.vector), result.provider, sparkId]
    );
    // Update in-memory state — use store action after store is created
    useSparkStore.getState().loadSparks().catch(() => {});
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
      const allRows = await querySQL<any>('SELECT * FROM sparks ORDER BY created_at DESC');

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const expiredIds: string[] = [];
      const activeSparks: Spark[] = [];

      for (const row of allRows) {
        const spark = rowToSpark(row);
        if (spark.deletedAt && spark.deletedAt < thirtyDaysAgo) {
          expiredIds.push(spark.id);
        } else if (!spark.deletedAt) {
          activeSparks.push(spark);
        }
      }

      if (expiredIds.length > 0) {
        for (const id of expiredIds) {
          await executeSQL('DELETE FROM sparks WHERE id = ?', [id]);
          await syncSparkFTS({ id, title: '', tags: [] }, 'delete');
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
      await executeSQL(
        'INSERT INTO sparks (id, title, type, status, tags, related, embedding, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [spark.id, spark.title, spark.type, spark.status, '[]', '[]', '[]', spark.createdAt, spark.updatedAt]
      );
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
    console.log('[sparkStore] selectSpark:', id);
    const spark = get().sparks.find(s => s.id === id) || null;
    console.log('[sparkStore] found spark:', spark?.id, spark?.title);
    set({ currentSpark: spark });
  },

  updateSpark: async (id, data) => {
    const updated = { ...data, updatedAt: now() };
    const current = get().sparks.find(s => s.id === id);
    set({
      sparks: get().sparks.map(s => (s.id === id ? { ...s, ...updated } : s)),
      currentSpark: get().currentSpark?.id === id
        ? { ...get().currentSpark!, ...updated }
        : get().currentSpark,
    });
    try {
      const sets: string[] = [];
      const values: unknown[] = [];
      if (updated.title !== undefined) { sets.push('title = ?'); values.push(updated.title); }
      if (updated.type !== undefined) { sets.push('type = ?'); values.push(updated.type); }
      if (updated.status !== undefined) { sets.push('status = ?'); values.push(updated.status); }
      if (updated.tags !== undefined) { sets.push('tags = ?'); values.push(JSON.stringify(updated.tags)); }
      if (updated.related !== undefined) { sets.push('related = ?'); values.push(JSON.stringify(updated.related)); }
      sets.push('updated_at = ?'); values.push(updated.updatedAt);
      values.push(id);
      await executeSQL(`UPDATE sparks SET ${sets.join(', ')} WHERE id = ?`, values);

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
      await executeSQL('UPDATE sparks SET deleted_at = ?, updated_at = ? WHERE id = ?', [deletedAt, now(), id]);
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

    if (filter.type) result = result.filter(s => s.type === filter.type);
    if (filter.status) result = result.filter(s => s.status === filter.status);

    return result;
  },

  // Relations
  loadRelations: async () => {
    try {
      const rows = await querySQL<any>('SELECT * FROM spark_relations ORDER BY created_at DESC');
      set({ relations: rows.map(rowToRelation) });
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
      await executeSQL(
        'INSERT INTO spark_relations (id, from_spark_id, to_spark_id, relation_type, created_at) VALUES (?, ?, ?, ?, ?)',
        [relation.id, relation.fromSparkId, relation.toSparkId, relation.relationType, relation.createdAt]
      );
      set({ relations: [relation, ...get().relations] });
    } catch (e) {
      console.error('Failed to save relation:', e);
      set({ relations: [relation, ...get().relations] });
    }
    get().updateSparkStatus(fromSparkId);
    get().updateSparkStatus(toSparkId);
  },

  removeRelation: async (id) => {
    const rel = get().relations.find(r => r.id === id);
    set({ relations: get().relations.filter(r => r.id !== id) });
    try {
      await executeSQL('DELETE FROM spark_relations WHERE id = ?', [id]);
    } catch (e) {
      console.error('Failed to remove relation:', e);
    }
    if (rel) {
      get().updateSparkStatus(rel.fromSparkId, true);
      get().updateSparkStatus(rel.toSparkId, true);
    }
  },

  getRelationsForSpark: (sparkId) => {
    return get().relations.filter(r => r.fromSparkId === sparkId || r.toSparkId === sparkId);
  },

  // Search
  setSearchQuery: (query) => set({ searchQuery: query }),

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
    const q = query.toLowerCase();
    const results = get().sparks.filter(s =>
      s.title.toLowerCase().includes(q) ||
      s.tags.some(t => t.toLowerCase().includes(q))
    );
    set({ searchResults: results, loading: false });
  },

  clearSearch: () => set({ searchQuery: '', searchResults: [] }),

  importSparks: async (sparksToImport, relationsToImport) => {
    let sparksCount = 0;
    let relationsCount = 0;

    for (const spark of sparksToImport) {
      try {
        await executeSQL(
          `INSERT INTO sparks (id, title, type, status, tags, related, embedding, embedding_provider, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET title = ?, type = ?, status = ?, tags = ?, related = ?, updated_at = ?`,
          [
            spark.id, spark.title, spark.type, spark.status,
            JSON.stringify(spark.tags), JSON.stringify(spark.related),
            JSON.stringify(spark.embedding), spark.embeddingProvider || null,
            spark.createdAt, spark.updatedAt,
            spark.title, spark.type, spark.status,
            JSON.stringify(spark.tags), JSON.stringify(spark.related), now(),
          ]
        );
        sparksCount++;
        syncSparkFTS(spark, 'delete');
        syncSparkFTS(spark, 'insert');
      } catch (e) {
        console.error('Failed to import spark:', e);
      }
    }

    for (const rel of relationsToImport) {
      try {
        await executeSQL(
          `INSERT INTO spark_relations (id, from_spark_id, to_spark_id, relation_type, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET from_spark_id = ?, to_spark_id = ?, relation_type = ?`,
          [rel.id, rel.fromSparkId, rel.toSparkId, rel.relationType, rel.createdAt,
           rel.fromSparkId, rel.toSparkId, rel.relationType]
        );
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
      const existing = await querySQL<{ source_url: string }>(
        'SELECT source_url FROM content_cards WHERE spark_id = ?',
        [sparkId]
      );
      const existingUrls = new Set(existing.map(r => r.source_url).filter(Boolean));

      let inserted = 0;
      for (const r of results) {
        if (!r.url || existingUrls.has(r.url)) continue;
        const card = {
          id: generateId(),
          sparkId,
          title: r.title.slice(0, 200) || '未命名资料',
          summary: r.snippet,
          content: r.snippet,
          sourceType: r.source,
          sourceUrl: r.url,
          createdAt: now(),
        };
        try {
          await executeSQL(
            'INSERT INTO content_cards (id, spark_id, title, summary, content, source_type, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [card.id, card.sparkId, card.title, card.summary, card.content, card.sourceType, card.sourceUrl, card.createdAt]
          );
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
      const cards = await querySQL<any>(
        'SELECT id FROM content_cards WHERE spark_id = ?',
        [sparkId]
      );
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
      if (!allowDemote && STATUS_ORDER[newStatus] <= STATUS_ORDER[current.status]) return;
      if (allowDemote && newStatus === current.status) return;

      await get().updateSpark(sparkId, { status: newStatus });
    } catch (e) {
      console.warn('updateSparkStatus failed (non-critical):', e);
    }
  },

  loadContentCards: async (sparkId) => {
    try {
      const rows = await querySQL<any>(
        'SELECT * FROM content_cards WHERE spark_id = ? ORDER BY created_at DESC',
        [sparkId]
      );
      return rows.map(rowToContentCard);
    } catch (e) {
      console.error('loadContentCards failed:', e);
      return [];
    }
  },

  deleteContentCard: async (cardId, sparkId) => {
    try {
      await executeSQL('DELETE FROM content_cards WHERE id = ?', [cardId]);
      // Recompute spark status (deletion may demote)
      await get().updateSparkStatus(sparkId, true);
      // If no more discussion_archive cards for this spark, clear archived flag on all its discussions
      const remaining = await querySQL<any>(
        "SELECT id FROM content_cards WHERE spark_id = ? AND source_type = 'discussion_archive'",
        [sparkId]
      );
      if (remaining.length === 0) {
        await executeSQL(
          'UPDATE discussions SET archived = 0 WHERE spark_id = ?',
          [sparkId]
        );
        // Update local state
        set({
          discussions: [] // will be reloaded by component calling loadDiscussions
        });
        // Trigger discussion store reload
        const { useDiscussionStore } = await import('./discussionStore');
        const disc = useDiscussionStore.getState().currentDiscussion;
        if (disc && disc.sparkId === sparkId) {
          useDiscussionStore.getState().loadDiscussions(sparkId);
        }
      }
    } catch (e) {
      console.error('deleteContentCard failed:', e);
    }
  },
}));
