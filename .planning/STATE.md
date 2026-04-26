# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-25)

**Core value:** The user can build instantaneous chord-recognition skill through unlimited self-paced reps, with a chord vocabulary that scales from triads to sus/9/13/m7b5/dim7 and supports inversions — using real instrument samples (piano default, guitar selectable).
**Current focus:** Phase 1 — Pure Domain

## Current Position

Phase: 1 of 5 (Pure Domain)
Plan: 0 of TBD in current phase
Status: Ready to plan
Last activity: 2026-04-25 — Roadmap created; all 58 v1 requirements mapped to 5 phases

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: —
- Trend: —

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- **Phase 1 entry:** Lock `CHROMATIC_NOTES` to sharp-canonical spelling (`A#` not `Bb`) as the first implementation decision — propagates through every subsequent module
- **Phase 1 entry:** Use stable localStorage key `jam-buddy.trainer` with `version: number` **inside** the JSON body (not embedded in the key) — enables future migration detection
- **Phase 2 entry:** Verify University of Iowa guitar sample license before writing any sampler code; CDN-vs-self-host decision must be locked
- **Phase 2 constraint:** `await Tone.start()` must live in the Play button `onClick` handler, NOT in `loadInstrument()` — iOS Safari gesture chain requirement
- **Phase 2 constraint:** Use generation counter for instrument-switch abort; dispose old sampler before constructing new one
- **Phase 3 constraint:** `sampler.releaseAll()` + `Tone.getTransport().stop()` + `Tone.getTransport().cancel()` + 50 ms pause before every `playProgression()` call

### Pending Todos

None yet.

### Blockers/Concerns

- **Pre-Phase-2 verification required:** University of Iowa `theremin.music.uiowa.edu` returned 401 during research. Must visit directly to confirm "without restrictions" policy applies to public hosting before any sampler implementation. Fallback: self-host the 36 OGG files from jsDelivr to `/public/samples/guitar/`.

## Session Continuity

Last session: 2026-04-25
Stopped at: Roadmap written; STATE.md and REQUIREMENTS.md traceability initialized
Resume file: None
