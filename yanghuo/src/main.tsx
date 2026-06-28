import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initDb } from './db/client'

initDb().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}).catch((err) => {
  console.error('Database initialization failed:', err);
  createRoot(document.getElementById('root')!).render(
    <div className="flex items-center justify-center min-h-[100dvh] bg-zinc-950 text-zinc-100">
      <div className="text-center">
        <p className="text-red-500 text-lg">数据库初始化失败</p>
        <p className="text-zinc-500 text-sm mt-2">{String(err.message || err)}</p>
      </div>
    </div>
  );
});