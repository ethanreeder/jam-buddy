# Phase 5: Integration — Context

**Gathered:** 2026-04-27
**Status:** Ready for planning
**Source:** Spec §4.1 (file layout), Phase 4 SUMMARY (deferred items list)

<domain>
## Phase Boundary

Plug the chord trainer into the existing jam-buddy app. By end of phase: a user opens the app, sees a "Chord Trainer" entry in the sidebar, clicks it, and gets the full trainer UI working with real audio. End-to-end Playwright test exercises the round flow and persistence. The deferred polish items from earlier phases also land here so the project ships in a clean state.

**In scope (REQ-driven):**
- **MODE-01:** Add `'chord-trainer'` to the `Mode` union in `src/types/index.ts`. Add the sidebar entry. Wire the route in `App.tsx`.
- **MODE-02:** Confirm existing chord-player / metronome / scale-explorer modes are unchanged and reachable.
- **TEST-02:** Playwright integration test exercising the full round flow: load app → switch to chord-trainer → select preset → play → submit guesses → verify feedback panel state → reload → verify prefs persist.

**In scope (polish — deferred items from Phases 1–4):**
- **DP-1 (Phase 4 deferred):** Headless-only timing race in `useTrainer.play()` reading a stale sampler `status` snapshot. Fix the wrapper so `play()` reads from the live `SamplerEngineCore` instance rather than the React state-snapshot field. Smoke driver should then work with a single Play click.
- **DP-2 (Phase 2 deferred):** WebKit/Safari can't decode Vorbis OGG, so guitar audio doesn't work on Safari. Add an MP3 fallback. Cleanest path: detect WebKit at sampler-construction time and load MP3 URLs instead of OGG. Use a parallel `tonejs-instrument-guitar-acoustic-mp3` package or self-host a small subset.
- **DP-3 (Phase 4 deferred):** `npm run build` exits non-zero due to pre-existing `tsc -b` errors. Fix the offending lines (the `_exhaustive: never = action` exhaustiveness pattern in `useTrainerState.ts` is one known offender; there may be others). Build should be green at phase end.
- **DP-4 (Phase 2 doc deferred):** REQUIREMENTS.md VOICE-03 still says "A2–A4" but the actual locked range is "E2–A4" (with overage to D5 acceptable per actual sample manifest). Update wording.

**Out of phase:**
- Real iOS hardware audio confirmation — user follow-up, can't be automated.
- Mobile responsive polish — post-v1.
- Custom user-saved named presets — v2.
- SRS/per-key stats — v2.

</domain>

<decisions>
## Implementation Decisions (locked)

### Mode integration

In `src/types/index.ts`:
```ts
export type Mode = 'chord-player' | 'metronome' | 'scale-explorer' | 'chord-trainer'
```

In `src/components/Sidebar.tsx` `NAV_ITEMS`:
```ts
{ id: 'chord-trainer', label: 'Chord Trainer', icon: '🎯' },
```
(Or another suitable emoji — keep consistent with existing icon style.)

In `src/App.tsx`:
- Add a switch case `case 'chord-trainer': return <ChordTrainer />` next to the existing mode renders.
- No changes to existing chord-player / metronome / scale-explorer cases.

### Headless race fix (DP-1)

Root cause: `useTrainer` exposes `samplerStatus` as a React-state snapshot. Inside `TrainerCore.play()`, the `await this.sampler.loadInstrument(...)` resolves before React commits the new `samplerStatus` snapshot, so the next read of `this.sampler.status` is stale.

Fix: pass `SamplerEngineCore` directly into `TrainerCore` (not the React-snapshot wrapper). The Core holds live mutable state. The hook's React-rendered `samplerStatus` remains a snapshot for UI consumption — that's still correct for rendering. But `TrainerCore` reads from the live Core instance.

Concretely: `TrainerCoreDeps` already accepts a sampler dependency. Make sure the dependency is the `SamplerEngineCore` instance (which has a live `.status` getter), not the React wrapper. The hook's `useSamplerEngine` already returns both — we adjust the wiring.

Add a dedicated unit test that simulates the race (resolve `loadInstrument`'s Promise while React's setState is pending) and asserts `play()` proceeds correctly.

### Safari MP3 fallback (DP-2)

Approach: register MP3 sample manifests alongside OGG in `src/training/samples.ts`. Add a `pickInstrumentManifest(instrument, ua = navigator.userAgent)` selector that returns the MP3 manifest when `isSafari(ua)` and OGG otherwise.

For piano (Salamander), MP3 is already the default — no change. For guitar, add `https://cdn.jsdelivr.net/npm/tonejs-instrument-guitar-acoustic-mp3@1.1.0/` (verify version via jsDelivr) with the same 37-note coverage. Verify URLs are reachable via the same HEAD-fetch pattern Phase 2 used.

`useSamplerEngine.loadInstrument` calls the selector when constructing the `Tone.Sampler`. The smoke session confirms guitar audio works on WebKit.

Inline note in `RoundControls` that says "Guitar uses Vorbis OGG samples; Safari currently can't decode them" can be removed or rephrased to a positive note about the MP3 fallback.

### Build cleanup (DP-3)

Run `npm run build` and address the errors that surface. The known one is `_exhaustive: never = action` in the reducer's exhaustive default branch — TypeScript may flag the unused `_exhaustive` variable, depending on tsconfig. Fix: prefix with double underscore (`__exhaustive`) to satisfy unused-var rules, OR call it `_: never = action` if the convention is single-underscore. Keep the exhaustiveness check intact.

If other errors surface, address them inline. Phase exit requires `npm run build` exit 0.

### REQUIREMENTS doc fix (DP-4)

Update VOICE-03 wording from "A2–A4 natural" to "E2–A4 (actual `tonejs-instrument-guitar-acoustic-{ogg,mp3}` sample range)" to match the locked GUITAR_RANGE constant.

### Playwright integration test (TEST-02)

`tests/integration/trainer.spec.ts` (or wherever the project's existing Playwright test config wants it — check `package.json` for `playwright.config` if it exists, otherwise add one).

Test exercises:
1. Visit dev server URL.
2. Verify sidebar shows all 4 modes.
3. Click "Chord Trainer".
4. Verify ChordTrainer panels render.
5. Click "Pop Foundations" preset.
6. Click Play.
7. Wait for audio to finish (status → 'guessing').
8. Submit correct chord guesses for each slot.
9. Verify FeedbackPanel shows all slots locked-correct.
10. Click Next.
11. Reload the page.
12. Verify the toggled chord set persisted.
13. Switch to "Chord Player" mode — verify the existing chord-player still works (no regression).

Tests run on Chromium for the gate; WebKit pass is bonus (now achievable after MP3 fallback).

### Locked-files invariant relaxes here

Phase 5 is allowed to modify:
- `src/types/index.ts` (add 'chord-trainer' to Mode union)
- `src/components/Sidebar.tsx` (add nav item)
- `src/App.tsx` (add route case)
- `src/hooks/useTrainer.ts` and `src/hooks/useSamplerEngine.ts` (DP-1 + DP-2)
- `src/training/samples.ts` (DP-2)
- `src/hooks/useTrainerState.ts` (DP-3 if exhaustive check needs adjustment)
- `vite.config.ts` / `tsconfig.app.json` (DP-3 if needed)
- `.planning/REQUIREMENTS.md` (DP-4)

But NOT:
- `src/utils/nashville.ts` (still off-limits)
- `src/components/ChordPlayer.tsx`, `src/components/Metronome.tsx`, `src/components/ScaleExplorer.tsx` (existing modes untouched)
- `src/hooks/useAudioEngine.ts` (existing audio engine untouched)

</decisions>

<specifics>
## Specific References

- **Spec §4.1:** File layout includes Mode union extension, Sidebar entry, App.tsx route case
- **Phase 4 SUMMARY:** documents DP-1 with suggested fix (live Core instance vs snapshot)
- **Phase 2 SUMMARY:** documents DP-2 with three options; this phase picks the MP3 fallback option
- **Existing components for reference (do NOT modify):** Sidebar.tsx, App.tsx — for the pattern, but THIS phase explicitly does modify them since that's the integration work

## Phase exit criteria

1. `'chord-trainer'` reachable from the sidebar; clicking shows `<ChordTrainer />`.
2. Existing chord-player, metronome, scale-explorer modes still work (regression check).
3. Playwright integration test passes on Chromium.
4. `npm run build` exits 0.
5. `npm test` exits 0 (≥504 tests, plus any new ones from DP fixes and integration test scaffolding).
6. Guitar audio works on WebKit (MP3 fallback verified via smoke).
7. Headless smoke harness no longer needs the two-click workaround.
8. All deferred items from earlier phases addressed or explicitly re-deferred with reason.

</specifics>

<deferred>
## Deferred to post-v1 (or remaining for user)

- Real iOS hardware audio confirmation — user runs the trainer on a physical iPhone/iPad
- Mobile responsive polish
- Custom user-saved named presets
- SRS-style scheduling
- Cloud sync / accounts
- Pre-rendered strummed-guitar chord samples

</deferred>

---

*Phase: 05-integration*
*Context gathered: 2026-04-27*
