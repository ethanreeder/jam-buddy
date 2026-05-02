# Music Buddy

A browser-based music practice app. Four modes:

- **Chord Trainer** — ear-training for diatonic progressions and inversions
- **Chord Player** — strum/arpeggiate a custom progression
- **Metronome** — tap-tempo, subdivisions, accent patterns
- **Scale Explorer** — visualize scales on piano + guitar fretboard

Built with React 19, Vite, Tailwind CSS, and Tone.js. Pure-domain music theory
lives under `src/training/`; audio output goes through `src/hooks/useSamplerEngine.ts`
(piano + acoustic guitar samples loaded from `tonejs.github.io` and
`cdn.jsdelivr.net`).

## Local development

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # vitest run, all unit + component suites
npm run test:watch   # vitest watch mode
npm run build        # tsc -b && vite build → dist/
npm run preview      # serve dist/ locally
```

## Deployment (Vercel)

Music Buddy is configured for Vercel preview deploys per branch. `main` deploys
to production; every other branch (e.g. `staging`) gets its own auto-generated
preview URL like `music-buddy-git-staging-<owner>.vercel.app`.

### First-time setup

You need to do this once on the machine you're deploying from:

```bash
npx vercel login    # browser-based auth
npx vercel link     # interactive — pick or create the Vercel project
```

`vercel link` writes `.vercel/` (already gitignored by Vercel's tooling) and
binds this repo to a Vercel project. After that, the project is configured.

### Deploy production

```bash
npm run deploy
# or directly:
npx vercel --prod
```

`vercel.json` at the repo root tells Vercel:

- `framework: vite`
- `buildCommand: npm run build`
- `outputDirectory: dist`

### Preview deploys (staging / feature branches)

Push any non-main branch to GitHub and Vercel auto-creates a preview deploy
the first time the project is connected to GitHub via the Vercel dashboard
(`vercel git connect`). Suggested workflow:

```bash
git checkout -b staging
git push -u origin staging
# → Vercel creates music-buddy-git-staging-<owner>.vercel.app
```

Subsequent pushes to `staging` redeploy that same URL. Open a PR; Vercel
comments with the preview link.

### What ships

`vercel.json` + `.vercelignore` ensure only the buildable code reaches Vercel.
Excluded from upload: `.planning/`, `.superpowers/`, `.playwright-trace/`,
`.playwright-mcp/`, `coverage/`, `docs/`, `tests/`, `scripts/`. The smoke
harness entries (`smoke.html`, `trainer-smoke.html`) ship to production —
they're harmless static pages and useful for live debugging.

## Project layout

```
src/
  App.tsx                      # mode router (default = Chord Trainer)
  components/
    ChordTrainer.tsx           # composition root
    Sidebar.tsx                # mode nav
    trainer/                   # Chord Trainer sub-components
  hooks/
    useTrainer.ts              # TrainerCore orchestration
    useSamplerEngine.ts        # Tone.js sampler wrapper
  training/                    # pure-domain music theory
    chordVocab.ts              # degree/quality/inversion vocabulary
    voicings.ts                # MIDI math, fitToKeyboard
    persistence.ts             # versioned localStorage I/O
    roundEngine.ts             # round generator
    stats.ts                   # per-chord lifetime stats
.planning/                     # GSD planning docs (NOT shipped to Vercel)
public/                        # static assets (favicon, icons)
```

## Locked invariant files

These files MUST NOT be modified without explicit instruction:

- `src/utils/nashville.ts`
- `src/hooks/useAudioEngine.ts`
- `src/hooks/useSamplerEngine.ts`
- `src/components/ChordPlayer.tsx`
- `src/components/Metronome.tsx`
- `src/components/ScaleExplorer.tsx`
