import { SparkCard, QuickInput } from './SparkCard';
import { SearchBar } from './SearchBar';
import { useSparkStore } from '../../stores/sparkStore';

interface SparkListProps {
  onSelectSpark?: (id: string) => void;
}

export function SparkList({ onSelectSpark }: SparkListProps) {
  const { filter, addSpark, setFilter, getFilteredSparks, searchQuery, deleteSpark, selectSpark } = useSparkStore();
  const filteredSparks = getFilteredSparks();
  const handleSelect = (id: string) => {
    console.log('[SparkList] handleSelect:', id, 'onSelectSpark exists:', !!onSelectSpark);
    // Direct store call — bypasses prop chain, works even if parent didn't re-render
    selectSpark(id);
    if (onSelectSpark) {
      onSelectSpark(id);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* 快速输入 */}
      <div className="p-4 border-b border-zinc-700">
        <QuickInput onSubmit={(title, type) => addSpark(title, type)} />
      </div>

      {/* 搜索 */}
      <div className="px-4 py-2 border-b border-zinc-800">
        <SearchBar />
      </div>

      {/* 筛选 */}
      <div className="px-4 py-2 border-b border-zinc-800 flex gap-2">
        <button
          onClick={() => setFilter({ type: undefined, status: undefined })}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            !filter.type && !filter.status ? 'bg-orange-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          全部
        </button>
        <button
          onClick={() => setFilter({ type: 'knowledge' })}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            filter.type === 'knowledge' ? 'bg-blue-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          知识
        </button>
        <button
          onClick={() => setFilter({ type: 'creative' })}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            filter.type === 'creative' ? 'bg-purple-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          创意
        </button>
      </div>

      {/* 火花列表 */}
      <div className="flex-1 overflow-y-auto">
        {filteredSparks.length === 0 ? (
          <div className="text-center text-zinc-500 py-12 px-4">
            <p className="text-4xl mb-2">🔥</p>
            <p className="text-sm">
              {searchQuery ? '没有匹配的火花' : '记录你的第一个想法吧'}
            </p>
          </div>
        ) : (
          filteredSparks.map((spark, i) => (
            <div key={spark.id} style={{ animationDelay: `${i * 40}ms` }} className="animate-spark-enter relative">
            <SparkCard
              spark={spark}
              onClick={handleSelect}
              onDelete={deleteSpark}
              searchQuery={searchQuery}
            />
            </div>
          ))
        )}
      </div>
    </div>
  );
}