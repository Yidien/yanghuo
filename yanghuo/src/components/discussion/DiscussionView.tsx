import { useState, useEffect, useRef, useCallback, memo } from 'react';
import type { ChatMessage, DepthLevel, Spark } from '../../types';
import { useDiscussionStore } from '../../stores/discussionStore';
import { useSparkStore } from '../../stores/sparkStore';
import { MarkdownRenderer } from '../shared/MarkdownRenderer';
import { ArchiveButton } from './ArchiveButton';

const DEPTH_OPTIONS: { key: DepthLevel; label: string }[] = [
  { key: 'eli5', label: '小白' },
  { key: 'textbook', label: '教科书' },
  { key: 'research', label: '研究' },
];

const SOURCE_FILTER_OPTIONS: { key: 'web' | 'paper' | 'knowledge' | 'community' | 'code' | 'compute'; label: string }[] = [
  { key: 'web', label: '网页' },
  { key: 'paper', label: '论文' },
  { key: 'knowledge', label: '百科' },
  { key: 'community', label: '社区' },
  { key: 'code', label: '代码' },
  { key: 'compute', label: '计算' },
];

const SOURCE_BADGE_STYLES: Record<string, string> = {
  web: 'bg-blue-500/10 text-blue-400',
  paper: 'bg-purple-500/10 text-purple-400',
  knowledge: 'bg-green-500/10 text-green-400',
  community: 'bg-amber-500/10 text-amber-400',
  code: 'bg-zinc-500/10 text-zinc-400',
  compute: 'bg-orange-500/10 text-orange-400',
};

const SOURCE_LABELS: Record<string, string> = {
  web: '网页',
  paper: '论文',
  knowledge: '百科',
  community: '社区',
  code: '代码',
  compute: '计算',
};

interface MessageBubbleProps {
  msg: ChatMessage;
  sparks: Spark[];
}

const MessageBubble = memo(function MessageBubble({ msg, sparks }: MessageBubbleProps) {
  return (
    <div className={`flex animate-message-enter ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm ${
        msg.role === 'user'
          ? 'bg-orange-500/20 text-orange-100 border border-orange-500/30'
          : 'bg-zinc-800 text-zinc-100 border border-zinc-700'
      }`}>
        <MarkdownRenderer content={msg.content} />
        {msg.depthLevel && msg.role === 'user' && (
          <div className="text-xs opacity-70 mt-1">
            {DEPTH_OPTIONS.find(d => d.key === msg.depthLevel)?.label}
          </div>
        )}
        {msg.localSparkIds && msg.localSparkIds.length > 0 && msg.role === 'assistant' && (
          <div className="mt-2 pt-2 border-t border-orange-500/20">
            <span className="text-xs text-orange-400">
              已引用 {msg.localSparkIds.length} 个本地火花
            </span>
            <div className="flex flex-wrap gap-1 mt-1">
              {msg.localSparkIds.map(id => {
                const spark = sparks.find(s => s.id === id);
                return spark ? (
                  <span key={id} className="px-1.5 py-0.5 bg-orange-500/10 border border-orange-500/20 rounded text-xs text-orange-400">
                    {spark.title}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        )}
        {msg.sources && msg.sources.length > 0 && (
          <div className="mt-2 pt-2 border-t border-orange-500/20 space-y-1">
            {msg.sources.map((s, si) => (
              <a key={si} href={s.url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-blue-400 hover:underline truncate">
                <span className={`px-1 py-0.5 rounded text-[10px] font-medium shrink-0 ${SOURCE_BADGE_STYLES[s.source] || 'bg-zinc-500/10 text-zinc-400'}`}>
                  {SOURCE_LABELS[s.source] || s.source}
                </span>
                <span className="truncate">{s.title}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

const MessageList = memo(function MessageList() {
  const currentDiscussion = useDiscussionStore(s => s.currentDiscussion);
  const streaming = useDiscussionStore(s => s.streaming);
  const streamingContent = useDiscussionStore(s => s.streamingContent);
  const sparks = useSparkStore(s => s.sparks);

  const scrollRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const threshold = 80;
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
  }, []);

  useEffect(() => {
    if (!isAtBottomRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [currentDiscussion?.messages.length, streamingContent]);

  useEffect(() => {
    isAtBottomRef.current = true;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [currentDiscussion?.id]);

  const messages = currentDiscussion?.messages || [];
  const isEmpty = messages.length === 0 && !streaming;

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="absolute inset-0 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4"
      style={{ overscrollBehavior: 'contain' }}
    >
      {isEmpty && (
        <div className="text-center text-zinc-500 py-12">
          <p className="text-3xl mb-2">🔥</p>
          <p>开始对话，选择深度后提问</p>
        </div>
      )}
      {messages.map((msg, i) => (
        <MessageBubble key={`${msg.timestamp}-${i}`} msg={msg} sparks={sparks} />
      ))}
      {streaming && streamingContent && (
        <div className="flex justify-start animate-message-enter">
          <div className="max-w-[80%] px-4 py-3 rounded-2xl bg-zinc-800 text-zinc-100 text-sm border border-zinc-700">
            <MarkdownRenderer content={streamingContent} />
            <span className="inline-block w-1.5 h-4 bg-orange-400 animate-cursor-blink ml-1 rounded-sm align-middle" />
          </div>
        </div>
      )}
      {streaming && !streamingContent && (
        <div className="flex justify-start animate-message-enter">
          <div className="max-w-[80%] px-4 py-3 rounded-2xl bg-zinc-800 text-zinc-100 text-sm border border-zinc-700">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-typing-dot" />
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-typing-dot" style={{ animationDelay: '200ms' }} />
              <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-typing-dot" style={{ animationDelay: '400ms' }} />
            </span>
          </div>
        </div>
      )}
      {/* Spacer at bottom so last message isn't hidden behind InputArea */}
      <div className="h-48 shrink-0" aria-hidden="true" />
    </div>
  );
});

const InputArea = memo(function InputArea() {
  const streaming = useDiscussionStore(s => s.streaming);
  const localContextEnabled = useDiscussionStore(s => s.localContextEnabled);
  const setLocalContextEnabled = useDiscussionStore(s => s.setLocalContextEnabled);
  const sourceFilter = useDiscussionStore(s => s.sourceFilter);
  const toggleSourceFilter = useDiscussionStore(s => s.toggleSourceFilter);
  const sendMessage = useDiscussionStore(s => s.sendMessage);
  const createDiscussion = useDiscussionStore(s => s.createDiscussion);
  const currentDiscussion = useDiscussionStore(s => s.currentDiscussion);
  const currentSpark = useSparkStore(s => s.currentSpark);

  const [input, setInput] = useState('');
  const [depth, setDepth] = useState<DepthLevel>('textbook');

  const handleSend = async () => {
    if (!input.trim() || !currentSpark) return;
    const msg = input.trim();
    setInput('');
    if (!currentDiscussion) {
      await createDiscussion(currentSpark.id, msg.slice(0, 50));
    }
    await sendMessage(msg, depth);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 z-10 bg-zinc-950/95 backdrop-blur-sm border-t border-zinc-700 px-6 py-4 space-y-3">
      {/* Depth selector + local context toggle */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {DEPTH_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setDepth(opt.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                depth === opt.key
                  ? 'bg-orange-500 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setLocalContextEnabled(!localContextEnabled)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
            localContextEnabled
              ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
              : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
          }`}
          title={localContextEnabled ? '已启用本地知识库引用' : '本地知识库引用已关闭'}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          本地
        </button>
      </div>

      {/* Source type filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] text-zinc-500 shrink-0">来源：</span>
        {SOURCE_FILTER_OPTIONS.map(opt => (
          <button
            key={opt.key}
            onClick={() => toggleSourceFilter(opt.key)}
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
              sourceFilter[opt.key]
                ? 'bg-zinc-700 text-zinc-200'
                : 'bg-zinc-800/50 text-zinc-600 line-through'
            }`}
            title={sourceFilter[opt.key] ? `已启用${opt.label}` : `已关闭${opt.label}`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Input — fixed at bottom, never moves */}
      <div className="flex gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="提问..."
          rows={2}
          className="bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-xl resize-none text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none flex-1 px-4 py-2"
        />
        <button
          onClick={handleSend}
          disabled={streaming || !input.trim()}
          className="px-4 py-2 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors self-end"
        >
          发送
        </button>
      </div>
    </div>
  );
});

export function DiscussionView() {
  const currentSpark = useSparkStore(s => s.currentSpark);
  const currentDiscussion = useDiscussionStore(s => s.currentDiscussion);
  const loadDiscussions = useDiscussionStore(s => s.loadDiscussions);

  useEffect(() => {
    if (currentSpark) {
      loadDiscussions(currentSpark.id);
    }
  }, [currentSpark?.id, loadDiscussions]);

  if (!currentSpark) return null;

  return (
    <div className="relative flex flex-col h-full min-h-0 overflow-hidden">
      {/* Header — fixed at top */}
      <div className="px-6 py-4 border-b border-zinc-700 shrink-0 relative z-20 bg-zinc-950">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold text-zinc-100 tracking-tight truncate">{currentSpark.title}</h2>
            {currentDiscussion && (
              <p className="text-sm text-zinc-400 mt-0.5 truncate">{currentDiscussion.title}</p>
            )}
          </div>
          {currentDiscussion && (
            <ArchiveButton
              discussionId={currentDiscussion.id}
              messageCount={currentDiscussion.messages.length}
            />
          )}
        </div>
      </div>

      {/* Messages — absolutely positioned scroll container, fills remaining space */}
      <MessageList />

      {/* Input — absolutely pinned to bottom, decoupled from message flow */}
      <InputArea />
    </div>
  );
}
