import { useState } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import type { Settings } from '../../types';

const PROVIDERS = [
  { key: 'deepseek' as const, label: 'DeepSeek', placeholder: 'sk-...' },
  { key: 'openai' as const, label: 'OpenAI', placeholder: 'sk-...' },
  { key: 'claude' as const, label: 'Claude', placeholder: 'sk-ant-...' },
] as const;

const DEPTH_OPTIONS = [
  { key: 'eli5' as const, label: '小白模式', desc: '通俗类比，零术语' },
  { key: 'textbook' as const, label: '教科书模式', desc: '系统讲解，术语附注' },
  { key: 'research' as const, label: '研究模式', desc: '前沿分析，学术严谨' },
] as const;

export function SettingsPage() {
  const { settings, updateSettings } = useSettingsStore();
  const [showKeys, setShowKeys] = useState(false);

  const apiKeyMap: Record<string, string> = {
    deepseek: settings.deepseekApiKey,
    openai: settings.openaiApiKey,
    claude: settings.claudeApiKey,
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      <div>
        <h2 className="text-xl font-bold text-zinc-100">设置</h2>
        <p className="text-sm text-zinc-400 mt-1">配置 API 密钥和默认选项</p>
      </div>

      {/* LLM Provider */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wide">LLM 提供商</h3>
        <div className="flex gap-2">
          {PROVIDERS.map(p => (
            <button
              key={p.key}
              onClick={() => updateSettings({ llmProvider: p.key })}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                settings.llmProvider === p.key
                  ? 'bg-orange-500 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* API Key */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-zinc-300">
            {PROVIDERS.find(p => p.key === settings.llmProvider)?.label} API Key
          </label>
          <div className="flex gap-2">
            <input
              type={showKeys ? 'text' : 'password'}
              value={apiKeyMap[settings.llmProvider] || ''}
              onChange={(e) => {
                const updates: Partial<Settings> = {};
                if (settings.llmProvider === 'deepseek') updates.deepseekApiKey = e.target.value;
                else if (settings.llmProvider === 'openai') updates.openaiApiKey = e.target.value;
                else if (settings.llmProvider === 'claude') updates.claudeApiKey = e.target.value;
                updateSettings(updates);
              }}
              placeholder={PROVIDERS.find(p => p.key === settings.llmProvider)?.placeholder}
              className="flex-1 px-3 py-2 bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none"
            />
            <button
              onClick={() => setShowKeys(!showKeys)}
              className="px-3 py-2 text-sm text-zinc-400 hover:text-zinc-200 border border-zinc-700 rounded-lg transition-colors"
            >
              {showKeys ? '隐藏' : '显示'}
            </button>
          </div>
        </div>
      </section>

      {/* Search API */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wide">搜索 API</h3>
        <div className="space-y-2">
          <label className="block text-sm font-medium text-zinc-300">Tavily API Key（可选）</label>
          <input
            type={showKeys ? 'text' : 'password'}
            value={settings.tavilyApiKey}
            onChange={(e) => updateSettings({ tavilyApiKey: e.target.value })}
            placeholder="tvly-..."
            className="w-full px-3 py-2 bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none"
          />
          <label className="block text-sm font-medium text-zinc-300">Brave API Key（可选）</label>
          <input
            type={showKeys ? 'text' : 'password'}
            value={settings.braveApiKey}
            onChange={(e) => updateSettings({ braveApiKey: e.target.value })}
            placeholder="BSA..."
            className="w-full px-3 py-2 bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none"
          />
        </div>
      </section>

      {/* Default Depth Level */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wide">默认深度</h3>
        <div className="space-y-2">
          {DEPTH_OPTIONS.map(opt => (
            <button
              key={opt.key}
              onClick={() => updateSettings({ defaultDepthLevel: opt.key })}
              className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                settings.defaultDepthLevel === opt.key
                  ? 'border-orange-500 bg-orange-500/15'
                  : 'border-zinc-700 hover:border-zinc-600'
              }`}
            >
              <div className="font-medium text-sm">{opt.label}</div>
              <div className="text-xs text-zinc-400 mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Ollama (advanced) */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wide">Ollama（高级）</h3>
        <label className="block text-sm font-medium text-zinc-300">Ollama Base URL</label>
        <input
          type="text"
          value={settings.ollamaBaseUrl}
          onChange={(e) => updateSettings({ ollamaBaseUrl: e.target.value })}
          className="w-full px-3 py-2 bg-zinc-800 text-zinc-100 placeholder-zinc-500 border border-zinc-700 rounded-lg text-sm focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 outline-none"
        />
      </section>
    </div>
  );
}