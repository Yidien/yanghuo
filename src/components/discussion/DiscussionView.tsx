import { useState, useRef, useEffect } from 'react';
import type { DepthLevel } from '../../types';
import { useDiscussionStore } from '../../stores/discussionStore';
import { useSparkStore } from '../../stores/sparkStore';
import { MarkdownRenderer } from '../shared/MarkdownRenderer';

const DEPTH_OPTIONS: { key: DepthLevel; label: string }[] = [
  { key: 'eli5', label: '小白' },
  { key: 'textbook', label: '教科书' },
  { key: 'research', label: '研究' },
];

export function DiscussionView() {
  const { currentSpark } = useSparkStore();
  const {
    currentDiscussion,
    streaming,
    streamingContent,
    createDiscussion,
    sendMessage,
    loadDiscussions,
  } = useDiscussionStore();
  const [input, setInput] = useState('');
  const [depth, setDepth] = useState<DepthLevel>('textbook');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentSpark) {
      loadDiscussions(currentSpark.id);
    }
  }, [currentSpark?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentDiscussion?.messages.length, streamingContent]);

  if (!currentSpark) return null;

  const handleSend = async () => {
    if (!input.trim()) return;
    const msg = input.trim();
    setInput('');

    let disc = currentDiscussion;
    if (!disc) {
      disc = await createDiscussion(currentSpark.id, msg.slice(0, 50));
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
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-warm-200 bg-white">
        <h2 className="text-lg font-bold text-warm-900 tracking-tight">{currentSpark.title}</h2>
        {currentDiscussion && (
          <p className="text-sm text-warm-500 mt-0.5">{currentDiscussion.title}</p>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {(!currentDiscussion || currentDiscussion.messages.length === 0) && (
          <div className="text-center text-warm-400 py-12">
            <p className="text-3xl mb-2">🔥</p>
            <p>开始对话，选择深度后提问</p>
          </div>
        )}
        {currentDiscussion?.messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm ${
              msg.role === 'user'
                ? 'bg-warm-900 text-white'
                : 'bg-warm-100 text-warm-900'
            }`}>
              <MarkdownRenderer content={msg.content} />
              {msg.depthLevel && msg.role === 'user' && (
                <div className="text-xs opacity-70 mt-1">
                  {DEPTH_OPTIONS.find(d => d.key === msg.depthLevel)?.label}
                </div>
              )}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 pt-2 border-t border-warm-200 space-y-1">
                  {msg.sources.map((s, si) => (
                    <a key={si} href={s.url} target="_blank" rel="noopener noreferrer"
                      className="block text-xs text-blue-500 hover:underline truncate">
                      {s.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {streaming && streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[80%] px-4 py-3 rounded-2xl bg-warm-100 text-warm-900 text-sm">
              <MarkdownRenderer content={streamingContent} />
              <span className="inline-block w-2 h-4 bg-warm-500 animate-pulse ml-1" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-warm-200 bg-white px-6 py-4">
        {/* Depth selector */}
        <div className="flex gap-2 mb-3">
          {DEPTH_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => setDepth(opt.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                depth === opt.key
                  ? 'bg-accent text-white'
                  : 'bg-warm-100 text-warm-600 hover:bg-warm-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="提问..."
            rows={2}
            className="flex-1 px-4 py-2 border border-warm-300 rounded-xl resize-none text-sm focus:ring-2 focus:ring-accent/30 focus:border-accent outline-none"
          />
          <button
            onClick={handleSend}
            disabled={streaming || !input.trim()}
            className="px-4 py-2 bg-accent text-white rounded-xl text-sm font-medium hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors self-end"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
}