import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite'
import { defineCustomElements } from 'jeep-sqlite/loader'
import './index.css'
import App from './App.tsx'

async function initWebPlatform() {
  const platform = Capacitor.getPlatform()
  if (platform !== 'web') return

  try {
    // Register jeep-sqlite custom elements
    await defineCustomElements(window)

    // Create jeep-sqlite element in DOM
    const jeepEl = document.createElement('jeep-sqlite')
    document.body.appendChild(jeepEl)
    await customElements.whenDefined('jeep-sqlite')

    // Initialize web store
    const sqlite = new SQLiteConnection(CapacitorSQLite)
    await sqlite.initWebStore()
    console.log('Web SQLite initialized')
  } catch (err) {
    console.error('Web SQLite init failed:', err)
  }
}

initWebPlatform().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})