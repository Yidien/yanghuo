import { CapacitorSQLite } from '@capacitor-community/sqlite';
import { useSparkStore } from '../stores/sparkStore';
import type { Spark, ContentCard } from '../types';

export interface LocalContextResult {
  context: string;
  sparkIds: string[];
  cardIds: string[];
}

async function searchSparksFTS(query: string): Promise<Spark[]> {
  try {
    const words = query.split(/\s+/).filter(w => w.length > 0);
    if (words.length === 0) return [];

    const ftsQuery = words.map(w => `"${w.replace(/"/g, '""')}"*`).join(' ');
    const result = await CapacitorSQLite.query({
      database: 'yanghuo',
      statement: `
        SELECT s.* FROM sparks s
        INNER JOIN sparks_fts fts ON s.rowid = fts.rowid
        WHERE sparks_fts MATCH ?
        ORDER BY rank
        LIMIT 10
      `,
      values: [ftsQuery],
    });

    if (result.values && result.values.length > 0) {
      return result.values.map((row: any) => ({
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
      }));
    }
  } catch (e) {
    console.warn('FTS5 search failed, falling back to local filter:', e);
  }
  return [];
}

function localFilterSearch(query: string, sparks: Spark[]): Spark[] {
  const q = query.toLowerCase();
  return sparks.filter(s =>
    s.title.toLowerCase().includes(q) ||
    s.tags.some(t => t.toLowerCase().includes(q))
  );
}

async function getContentCardsForSparks(sparkIds: string[]): Promise<ContentCard[]> {
  if (sparkIds.length === 0) return [];
  try {
    const placeholders = sparkIds.map(() => '?').join(',');
    const result = await CapacitorSQLite.query({
      database: 'yanghuo',
      statement: `
        SELECT * FROM content_cards
        WHERE spark_id IN (${placeholders})
        ORDER BY created_at DESC
        LIMIT 20
      `,
      values: sparkIds,
    });

    if (result.values && result.values.length > 0) {
      return result.values.map((row: any) => ({
        id: row.id,
        sparkId: row.spark_id,
        title: row.title,
        summary: row.summary || '',
        content: row.content,
        sourceType: row.source_type,
        sourceUrl: row.source_url,
        depthLevel: row.depth_level,
        createdAt: row.created_at,
      }));
    }
  } catch (e) {
    console.warn('Failed to load content cards:', e);
  }
  return [];
}

function buildContextString(
  sparks: Spark[],
  cards: ContentCard[],
  sourceLabel: string,
): string {
  if (sparks.length === 0) return '';

  const lines: string[] = [`--- ${sourceLabel} ---`];

  for (const spark of sparks) {
    lines.push(`\n[火花] ${spark.title}`);
    if (spark.tags.length > 0) {
      lines.push(`  标签: ${spark.tags.join(', ')}`);
    }

    const sparkCards = cards.filter(c => c.sparkId === spark.id);
    for (const card of sparkCards) {
      lines.push(`  [参考资料] ${card.title}`);
      if (card.summary) {
        lines.push(`    ${card.summary}`);
      }
      const contentPreview = card.content.slice(0, 300);
      lines.push(`    ${contentPreview}${card.content.length > 300 ? '...' : ''}`);
    }
  }

  return lines.join('\n');
}

/**
 * Search local knowledge base for relevant sparks and reference materials.
 * Results are injected into LLM system prompt as context.
 */
export async function searchLocalContext(
  query: string,
  currentSparkId?: string,
): Promise<LocalContextResult> {
  const { sparks } = useSparkStore.getState();

  // Exclude current spark from search
  const searchPool = currentSparkId
    ? sparks.filter(s => s.id !== currentSparkId)
    : sparks;

  if (searchPool.length === 0) return { context: '', sparkIds: [], cardIds: [] };

  // Try FTS5 first, fall back to local filter
  let matchedSparks = await searchSparksFTS(query);
  if (matchedSparks.length === 0) {
    matchedSparks = localFilterSearch(query, searchPool).slice(0, 5);
  } else {
    // Filter out current spark from FTS results too
    matchedSparks = matchedSparks.filter(s => s.id !== currentSparkId).slice(0, 5);
  }

  if (matchedSparks.length === 0) return { context: '', sparkIds: [], cardIds: [] };

  // Load content cards for matched sparks
  const sparkIds = matchedSparks.map(s => s.id);
  const cards = await getContentCardsForSparks(sparkIds);

  const context = buildContextString(matchedSparks, cards, '你的本地知识库中有以下相关内容');
  return {
    context,
    sparkIds,
    cardIds: cards.map(c => c.id),
  };
}

/**
 * Get all related sparks (direct 1-hop) for a given spark,
 * plus their content cards, formatted as LLM context.
 */
export async function getRelatedSparkContext(
  sparkId: string,
): Promise<LocalContextResult> {
  const { sparks, relations } = useSparkStore.getState();

  // Find all relations involving this spark
  const relatedRelations = relations.filter(
    r => r.fromSparkId === sparkId || r.toSparkId === sparkId,
  );

  if (relatedRelations.length === 0) return { context: '', sparkIds: [], cardIds: [] };

  // Get unique related spark IDs
  const relatedIds = new Set<string>();
  for (const r of relatedRelations) {
    if (r.fromSparkId !== sparkId) relatedIds.add(r.fromSparkId);
    if (r.toSparkId !== sparkId) relatedIds.add(r.toSparkId);
  }

  const relatedSparks = sparks.filter(s => relatedIds.has(s.id));
  if (relatedSparks.length === 0) return { context: '', sparkIds: [], cardIds: [] };

  // Load content cards for related sparks
  const sparkIds = relatedSparks.map(s => s.id);
  const cards = await getContentCardsForSparks(sparkIds);

  const context = buildContextString(relatedSparks, cards, '以下是你当前火花关联的其他火花');
  return {
    context,
    sparkIds,
    cardIds: cards.map(c => c.id),
  };
}

/**
 * Build full local context for a conversation turn:
 * 1. Related sparks (Phase 2.4)
 * 2. Text-matched local sparks + cards (Phase 2.3)
 */
export async function buildFullLocalContext(
  query: string,
  sparkId: string,
): Promise<{ systemContext: string; usedSparkIds: string[] }> {
  const [relatedResult, searchResult] = await Promise.all([
    getRelatedSparkContext(sparkId),
    searchLocalContext(query, sparkId),
  ]);

  const parts: string[] = [];
  const allSparkIds = new Set<string>();

  if (relatedResult.context) {
    parts.push(relatedResult.context);
    for (const id of relatedResult.sparkIds) allSparkIds.add(id);
  }

  if (searchResult.context) {
    parts.push(searchResult.context);
    for (const id of searchResult.sparkIds) allSparkIds.add(id);
  }

  return {
    systemContext: parts.join('\n\n'),
    usedSparkIds: Array.from(allSparkIds),
  };
}
