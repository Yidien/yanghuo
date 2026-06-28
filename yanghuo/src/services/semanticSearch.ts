import type { Spark } from '../types';
import { searchSparksFTS } from '../db/client';
import { generateEmbedding, isEmbeddingAvailable } from './embedding';

const FTS_WEIGHT = 0.4;
const EMBEDDING_WEIGHT = 0.6;
const EMBEDDING_THRESHOLD = 0.25;
const MAX_RESULTS = 20;

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export interface ScoredSpark {
  spark: Spark;
  score: number;
  ftsScore: number;
  embeddingScore: number;
}

export async function embeddingSearch(query: string, allSparks: Spark[]): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  if (!isEmbeddingAvailable()) return result;
  const queryEmbedding = await generateEmbedding(query);
  if (!queryEmbedding || queryEmbedding.length === 0) return result;
  for (const spark of allSparks) {
    if (!spark.embedding || spark.embedding.length === 0) continue;
    if (spark.embedding.length !== queryEmbedding.length) continue;
    const sim = cosineSimilarity(queryEmbedding, spark.embedding);
    if (sim > EMBEDDING_THRESHOLD) {
      result.set(spark.id, sim);
    }
  }
  return result;
}

export async function hybridSearch(query: string, allSparks: Spark[]): Promise<Spark[]> {
  if (!query.trim()) return [];

  const sparkMap = new Map(allSparks.map(s => [s.id, s]));

  let ftsResults: Spark[] = [];
  try {
    const raw = await searchSparksFTS(query);
    ftsResults = raw.filter(s => sparkMap.has(s.id)).map(s => sparkMap.get(s.id)!);
  } catch {
    // FTS5 may not be available
  }
  const ftsMap = new Map<string, number>();
  ftsResults.forEach((s, i) => {
    ftsMap.set(s.id, Math.max(0.1, 1.0 - i * 0.1));
  });

  const embeddingMap = await embeddingSearch(query, allSparks);

  const allIds = new Set([...ftsMap.keys(), ...embeddingMap.keys()]);
  const merged: ScoredSpark[] = [];
  for (const id of allIds) {
    const spark = sparkMap.get(id);
    if (!spark) continue;
    const ftsScore = ftsMap.get(id) || 0;
    const embeddingScore = embeddingMap.get(id) || 0;
    const combined = FTS_WEIGHT * ftsScore + EMBEDDING_WEIGHT * embeddingScore;
    merged.push({ spark, score: combined, ftsScore, embeddingScore });
  }
  merged.sort((a, b) => b.score - a.score);

  return merged.slice(0, MAX_RESULTS).map(m => m.spark);
}
