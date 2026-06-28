import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const sparks = sqliteTable('sparks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  type: text('type', { enum: ['knowledge', 'creative'] }).notNull(),
  status: text('status', { enum: ['ember', 'small_fire', 'bonfire'] }).notNull().default('ember'),
  tags: text('tags', { mode: 'json' }).$type<string[]>().default([]),
  related: text('related', { mode: 'json' }).$type<string[]>().default([]),
  embedding: text('embedding', { mode: 'json' }).$type<number[]>().default([]),
  embeddingProvider: text('embedding_provider'),
  deletedAt: text('deleted_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const contentCards = sqliteTable('content_cards', {
  id: text('id').primaryKey(),
  sparkId: text('spark_id').notNull().references(() => sparks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  summary: text('summary'),
  content: text('content').notNull(),
  sourceType: text('source_type', { enum: ['web', 'paper', 'knowledge', 'community', 'code', 'compute', 'discussion_archive', 'manual'] }).notNull(),
  sourceUrl: text('source_url'),
  depthLevel: text('depth_level', { enum: ['eli5', 'textbook', 'research'] }),
  createdAt: text('created_at').notNull(),
});

export const discussions = sqliteTable('discussions', {
  id: text('id').primaryKey(),
  sparkId: text('spark_id').notNull().references(() => sparks.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  messages: text('messages', { mode: 'json' }).notNull().$type<import('../types').ChatMessage[]>().default([]),
  archived: integer('archived', { mode: 'boolean' }).default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const sparkRelations = sqliteTable('spark_relations', {
  id: text('id').primaryKey(),
  fromSparkId: text('from_spark_id').notNull().references(() => sparks.id, { onDelete: 'cascade' }),
  toSparkId: text('to_spark_id').notNull().references(() => sparks.id, { onDelete: 'cascade' }),
  relationType: text('relation_type').notNull(),
  createdAt: text('created_at').notNull(),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const shares = sqliteTable('shares', {
  id: text('id').primaryKey(),
  token: text('token').unique().notNull(),
  sparkId: text('spark_id').notNull().references(() => sparks.id),
  content: text('content', { mode: 'json' }).notNull(),
  createdAt: text('created_at').notNull(),
});