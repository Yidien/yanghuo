// 养火核心类型定义

export type SparkType = 'knowledge' | 'creative';
export type SparkStatus = 'ember' | 'small_fire' | 'bonfire';
export type DepthLevel = 'eli5' | 'textbook' | 'research';
export type SourceType = 'web' | 'paper' | 'knowledge' | 'community' | 'code' | 'compute' | 'discussion_archive' | 'manual';
export type RelationType =
  | 'derived_from' | 'related_to' | 'contrasts_with'
  | 'narrative_cause' | 'character_relation' | 'setting_dependency';

export interface Spark {
  id: string;
  title: string;
  type: SparkType;
  status: SparkStatus;
  tags: string[];
  related: string[];
  embedding: number[];
  embeddingProvider?: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SparkRelation {
  id: string;
  fromSparkId: string;
  toSparkId: string;
  relationType: RelationType;
  createdAt: string;
}

export interface ContentCard {
  id: string;
  sparkId: string;
  title: string;
  summary: string;
  content: string;
  sourceType: SourceType;
  sourceUrl?: string;
  depthLevel?: DepthLevel;
  createdAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  depthLevel?: DepthLevel;
  timestamp: string;
  sources?: SearchResult[];
  localSparkIds?: string[];
}

export interface Discussion {
  id: string;
  sparkId: string;
  title: string;
  messages: ChatMessage[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: 'web' | 'paper' | 'knowledge' | 'community' | 'code' | 'compute';
}

export interface ArchiveResult {
  title: string;
  summary: string;
  keyPoints: string[];
  sources: string[];
  discussionId: string;
}

export interface CreateSparkInput {
  title: string;
  type: SparkType;
  tags?: string[];
}

export interface SendMessageInput {
  sparkId: string;
  message: string;
  depthLevel: DepthLevel;
  discussionId?: string;
}

export interface Settings {
  llmProvider: 'deepseek' | 'openai' | 'claude' | 'ollama';
  deepseekApiKey: string;
  openaiApiKey: string;
  claudeApiKey: string;
  ollamaBaseUrl: string;
  tavilyApiKey: string;
  braveApiKey: string;
  defaultDepthLevel: DepthLevel;
}