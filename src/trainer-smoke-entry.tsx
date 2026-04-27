/**
 * Phase 4 trainer smoke harness — sibling to smoke-entry.tsx.
 * Plan 04-04 swaps in <ChordTrainer />.
 * NOT imported by App.tsx or main.tsx (smoke-only entry per Vite multi-page input).
 */
import React from 'react'
import { createRoot } from 'react-dom/client'
import { ChordTrainer } from './components/ChordTrainer'
import './index.css'

const root = document.getElementById('trainer-smoke-root')
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <ChordTrainer />
    </React.StrictMode>
  )
}
