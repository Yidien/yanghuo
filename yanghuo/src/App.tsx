import { useEffect, useState } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { initDb } from './db/client';
import { useSettingsStore } from './stores/settingsStore';
import { useSparkStore } from './stores/sparkStore';

function App() {
  const [dbReady, setDbReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadSettings = useSettingsStore(s => s.loadSettings);
  const loadSparks = useSparkStore(s => s.loadSparks);

  useEffect(() => {
    initDb()
      .then(() => Promise.all([loadSettings(), loadSparks()]))
      .then(() => setDbReady(true))
      .catch((err) => {
        console.error('Failed to initialize database:', err);
        setError(err.message);
      });
  }, []);

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh]">
        <div className="text-center">
          <p className="text-red-500 text-lg">数据库初始化失败</p>
          <p className="text-zinc-500 text-sm mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!dbReady) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh]">
        <div className="text-center">
          <p className="text-4xl mb-2">🔥</p>
          <p className="text-zinc-500">正在初始化...</p>
        </div>
      </div>
    );
  }

  return <AppLayout />;
}

export default App;