/**
 * Phase 4 trainer smoke harness — sibling to smoke-entry.tsx.
 * Plan 04-01 mounts a placeholder; plan 04-04 swaps in <ChordTrainer />.
 * NOT imported by App.tsx or main.tsx.
 */
import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = document.getElementById('trainer-smoke-root')
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <div className="text-white bg-zinc-900 p-8 min-h-screen">
        <h1 className="text-2xl font-bold">Trainer Smoke Harness — placeholder</h1>
        <p className="text-zinc-400 mt-2">
          ChordTrainer mounts here in plan 04-04.
        </p>
      </div>
    </React.StrictMode>
  )
}
