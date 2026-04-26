# Pitfalls Research

**Domain:** Tone.js + sample-based audio + browser ear-training UX
**Researched:** 2026-04-25
**Confidence:** HIGH (Tone.js-specific items verified via official docs and GitHub issues; UX and music-theory items from established patterns with MEDIUM confidence where no official source exists)

---

## Critical Pitfalls

### Pitfall 1: AudioContext Suspended on First Play (Especially Mobile Safari)

**What goes wrong:**
The Web Audio API's `AudioContext` starts in `"suspended"` state on every page load. If `Tone.start()` is not `await`-ed inside a direct user-gesture handler (a synchronous click/touchend), the transport starts but audio is silently swallowed. On iOS Safari this is not a soft failure — no audio is produced and no error is thrown unless you explicitly check `Tone.context.state`.

**Why it happens:**
Browsers enforce that audio contexts must be resumed from a user gesture. Wrapping `Tone.start()` in an async function or calling it inside a `useEffect` instead of directly in a button's `onClick` handler breaks the gesture-chain requirement on Safari. The existing `useAudioEngine` already calls `await Tone.start()` at the top of `start()` — the new `useSamplerEngine` must do the same. The risk is that `loadInstrument()` is called on mount and `playProgression()` is called later; if `Tone.start()` is placed in `loadInstrument` rather than in the play action, the gesture chain is broken.

**How to avoid:**
- Call `await Tone.start()` at the very beginning of the user-triggered play path (i.e., inside the handler for the Play button), not during sample loading.
- After `Tone.start()`, verify `Tone.context.state === "running"` before scheduling events; surface a banner if not.
- Keep `loadInstrument()` as a pure load operation — no `Tone.start()` inside it.
- Pattern from existing engine to follow: `start()` calls `await Tone.start()` first, then sets up the Transport.

**Warning signs:**
- Play button appears to work but no sound on first load in Safari/iOS.
- `Tone.context.state` logs `"suspended"` after pressing Play.
- Audio works on desktop Chrome but silent on mobile.

**Spec coverage:**
- Spec §7 addresses this: "AudioContext suspended — first Play awaits `Tone.start()`." — **Spec covers it**. Gap: spec doesn't specify that `Tone.start()` must live in the play handler specifically, not in `loadInstrument`. Ensure phase implementation places it correctly.

**Phase to address:** SAMPLER-ENGINE phase (useSamplerEngine.ts implementation).

---

### Pitfall 2: Sampler `loaded` Promise Race — Playing Before Buffers Are Ready

**What goes wrong:**
`Tone.Sampler` loads buffers asynchronously. If `triggerAttackRelease` is called before all buffers have resolved, Tone.js throws "buffer is either not set or not loaded." This surfaces as silent failure or a thrown error depending on Tone version. The race is easy to introduce when the user clicks Play immediately after selecting an instrument — especially on slow connections.

**Why it happens:**
Developers check `sampler.loaded` (the boolean accessor) at mount time — it's `false` at construction but becomes `true` asynchronously. The `onload` callback fires once, but if the component re-renders or the instrument is switched before the previous sampler is fully loaded, the old promise may resolve after the new sampler is already active.

**How to avoid:**
- Use `await Tone.loaded()` before any playback. `Tone.loaded()` returns a Promise that resolves when all pending buffers across all instruments are ready — safer than per-sampler `onload` in multi-instrument scenarios.
- Track loading state in `useSamplerEngine` as a React state (`"idle" | "loading" | "ready" | "error"`). Expose this as `status`.
- When switching instruments (`loadInstrument("guitar")`), call `.dispose()` on the old sampler, construct the new one, then `await Tone.loaded()` before updating status to `"ready"`. Abort the previous load if a second switch arrives before the first completes (use an AbortController pattern or a generation counter).
- `RoundPlayer` disables the Play button whenever `status !== "ready"` — the spec already calls for this.

**Warning signs:**
- "buffer is either not set or not loaded" error in console.
- Silent playback after switching instruments.
- Works on fast connections but fails on throttled network.

**Spec coverage:**
- Spec §7: "Sample load failure — `useSamplerEngine` surfaces `{ status: 'error', error }`." — **Spec covers the error surface**. Gap: spec does not describe the instrument-switch abort pattern (generation counter / dispose-before-reload). This needs explicit implementation.

**Phase to address:** SAMPLER-ENGINE phase.

---

### Pitfall 3: Replay Triggering Samples Mid-Decay — Clicks and Polyphony Overflow

**What goes wrong:**
When the user clicks Replay while a previous chord is still in its release tail, `triggerAttackRelease` is called again on the same pitch. Tone.Sampler creates a new voice for the same note without killing the existing one. The result is either an audible click/pop (gain envelope collision), doubled volume, or voice-stealing cutoff — all of which sound broken and confuse the user during ear-training.

**Why it happens:**
Tone.Sampler is inherently polyphonic — it does not auto-kill an existing voice on the same note. Triggering a chord replay while the decay is still active adds a second, out-of-phase layer. The issue is worse with piano samples that have 2–5 second release tails.

**How to avoid:**
- Before calling `playProgression()` on Replay, call `sampler.releaseAll()` to immediately cut all held notes, then introduce a short gap (e.g., `Tone.getTransport().stop()` + a 50–100 ms silence) before restarting. The silence prevents the abrupt cut-to-replay from sounding like a glitch.
- Stop and fully reset the Transport before every play/replay: `Tone.getTransport().stop(); Tone.getTransport().position = 0`.
- Do not call `triggerAttackRelease` directly from a UI handler mid-transport — always route through the transport-scheduled path so timing is deterministic.

**Warning signs:**
- Audible "thump" or doubled notes on Replay.
- Volume sounds louder on second play of the same progression.
- Particularly noticeable on sustain-heavy piano chords.

**Spec coverage:**
- Spec §4.4 RoundPlayer: "Replay always available." — **Gap**: spec doesn't specify how to cut the previous playback before restarting. Needs explicit implementation detail in the phase.

**Phase to address:** ROUND-PLAYER phase.

---

### Pitfall 4: `Tone.Draw` Callback Fired Too Late for Answer-Grid Highlighting

**What goes wrong:**
The chord-name highlight in FeedbackPanel must stay in sync with playback. If you use Transport callback time directly for a `setState` call (instead of `Tone.getDraw().schedule()`), React state updates happen in the audio thread at an unpredictable offset before the scheduled time, causing the highlight to appear before the chord sounds. Conversely, if the `lookAhead` is too large and `Tone.Draw`'s `anticipation` default (8 ms) is too small, the visual update fires after the chord sounds.

**Why it happens:**
The existing `useAudioEngine` already uses `Tone.getDraw().schedule()` correctly. The risk is in `useSamplerEngine`'s `onChordStart` callback — if the implementer doesn't copy this pattern, they may call `setState` directly from the Transport callback, which runs in the audio worklet thread context.

**How to avoid:**
- Mirror the existing engine's pattern exactly: all `onChordStart` (UI state updates) go through `Tone.getDraw().schedule(callback, time)`.
- Keep `Tone.getContext().lookAhead = 0.3` (already set by the existing engine on the shared Transport). Do not change this in `useSamplerEngine`; the Transport is shared.
- `Tone.Draw`'s default `anticipation` of 8 ms (half an animation frame) is adequate for 90 BPM; no tuning needed.

**Warning signs:**
- Chord highlight appears 1–2 chords ahead of audio (Transport callback used directly).
- Highlight lags by a visible frame (lookAhead reduced below 0.1 s).

**Spec coverage:**
- Spec §4.3 useSamplerEngine: "`playProgression(chords, tempo, onChordStart)`." — **Gap**: spec doesn't specify that `onChordStart` must be wrapped in `Tone.getDraw().schedule()`. Add this explicitly to the implementation plan.

**Phase to address:** SAMPLER-ENGINE phase; verify pattern mirrors `useAudioEngine`.

---

### Pitfall 5: Chord Inversion Bass Note Crossing an Octave Boundary

**What goes wrong:**
When computing a voiced chord for a first- or second-inversion, naive interval math places the non-root bass note below the root in MIDI pitch space, which is correct — but only if the subsequent upper voices are placed above the bass, not in a lower octave. The bug: code computes intervals relative to the root at `baseOctave`, then applies inversion by moving the bass note down a fixed semitone count, without checking whether the result causes other voices to cross into `baseOctave - 1`. The chord ends up with voices in the wrong octave order — e.g., a C major first inversion voiced `E3 C3 G3` instead of `E3 G3 C4`.

**Why it happens:**
Inversion logic is often implemented as "rotate the interval array then apply to root," which works in abstract semitone space but fails when converted to absolute MIDI pitches. For second inversion (fifth in the bass), the bass is 7 semitones below the root — if root is C3 (MIDI 48), bass is F2 (MIDI 41). The remaining voices must be voiced above F2, not above C3.

**How to avoid:**
- In `voicings.ts`, after computing the bass note for the inversion, build all remaining voices upward from the bass pitch, not from `baseOctave`. The pattern:
  1. Compute bass pitch = `rootPitch - inversionIntervalDown` (or `rootPitch + (12 - inversionIntervalDown) % 12` if you prefer ascending logic).
  2. Stack each subsequent interval above the bass, wrapping upward if a computed pitch falls at or below the previous voice.
- Write Vitest spot-checks for every inversion on at least three qualities (maj, min7, m7b5) — the spec already calls for this in §8.1.
- Validate that the returned pitch array is strictly ascending in MIDI number.

**Warning signs:**
- Unit tests for `voicings.ts` show `[E3, C3, G3]` — middle note lower than first.
- Piano chord sounds muddy or has a "missing" note (two notes land at the same pitch).
- Guitar voicings sound cramped — all notes within 4 semitones.

**Spec coverage:**
- Spec §8.1 voicings tests: "V7 first inversion, iim7b5 in F." — **Spec covers it via tests**. Gap: the test plan spot-checks specific chords but doesn't mandate the "strictly ascending MIDI" assertion. Add this invariant to every voicings test.

**Phase to address:** VOICINGS phase.

---

### Pitfall 6: Enharmonic Mismatch Between `chordRootPitch` and Tone.js Note Names

**What goes wrong:**
Tone.js note names use sharps by convention (e.g., `"C#4"` not `"Db4"`). If `chordRootPitch` returns flat spellings (e.g., `"Bb3"`, `"Eb4"`), and Tone.Sampler only has samples mapped to sharp equivalents, the sampler may fail to find the nearest sample and produce silence or a pitch error.

**Why it happens:**
Musical keys like F major, Bb major, and Eb major have flat roots. A lookup table indexed by key name can produce flat spellings if it's built from standard circle-of-fifths notation. Tone.js's pitch parser does accept both `"Bb3"` and `"A#3"`, but the Sampler's internal sample-to-pitch mapping must be consistent — if your sample URLs use sharp names and your trigger calls use flat names, the pitch distance calculation may choose the wrong nearest sample.

**How to avoid:**
- In `chordVocab.ts`, define `CHROMATIC_NOTES` as a canonical sharp-spelled array (`["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]`).
- `chordRootPitch` should always return sharp-spelled Tone.js note strings (e.g., `"A#3"` not `"Bb3"`).
- The Salamander piano sample filenames use sharp notation — keep the sample URL keys consistent.
- Add a unit test asserting that `chordRootPitch` for every `DegreeSymbol` in every key returns a string that is in the canonical sharp set.

**Warning signs:**
- F major or Bb major key produces silent notes for certain chords.
- Console warnings from Tone.js about unrecognized note names.
- `chordRootPitch` unit tests pass but playback silently drops one voice.

**Spec coverage:**
- Spec §4.3 chordVocab: mentions `CHROMATIC_NOTES`/`KEYS` shared. — **Gap**: spec doesn't explicitly call out flat/sharp canonical form. This is an implementation decision that must be locked early.

**Phase to address:** CHORD-VOCAB phase (first phase of implementation).

---

### Pitfall 7: Sample Asset License Trap — "Free" Libraries That Are Not Redistributable

**What goes wrong:**
Many sample libraries advertised as "free" carry non-redistribution or non-commercial-only clauses. Building the app around a non-redistributable library means the entire sample pipeline must be replaced before any public hosting. This has bitten browser audio projects repeatedly — the license issue isn't discovered until deployment time.

**Why it happens:**
Developers download samples that are free-to-use locally, don't read the full license, and embed them in `/public`. Common traps: Creative Commons NonCommercial (CC BY-NC), "free for personal use," and SFZ libraries with GPL-2-only copyleft that doesn't permit sublicensing in web apps.

**How to avoid:**
- Salamander Grand Piano: originally CC BY 3.0, now declared public domain as of 2022 — safe. Source: Internet Archive listing. Verify before using any derivative "lite" version; some repackagings have added their own licensing terms.
- For guitar: use `nbrosowsky/tonejs-instruments` guitar samples (public domain sources, explicitly documented in `sample-source-info.txt`) or a library whose README explicitly states CC0/public domain. Do not use samples from music production sites without reading the full EULA.
- Add a `LICENSES.md` in `/public/samples/` listing each library's license and source URL. This is both a legal record and a forcing function to verify before embedding.

**Warning signs:**
- Sample library README says "free" but links to a full EULA page, not a license badge.
- No explicit license file in the downloaded archive.
- Library page uses "royalty-free" (a production term, not a copyright term — does not mean you can redistribute).

**Spec coverage:**
- Spec §4.3 samples.ts: "Guitar: a free, redistributable single-note library to be selected during planning." — **Spec flags this as an open item**. Must be resolved in Phase 1 research; do not defer past the SAMPLER-ENGINE phase.

**Phase to address:** Phase 1 research (before any SAMPLER-ENGINE implementation). Open item per spec §9.

---

### Pitfall 8: Sample Bundle Size Blowing Up the Deploy

**What goes wrong:**
The full Salamander Grand Piano is 1.12 GB uncompressed. Even a "web optimized" MP3 version of all 88 notes × multiple velocities can reach 50–150 MB. Embedding all of these in `/public` causes: (a) first-paint delay as Vite copies them to `dist`, (b) deploy quota issues on Netlify/Vercel (free tiers have 100–500 MB limits), (c) 30–60 second sample load times on mobile.

**Why it happens:**
Developers copy the full library into `/public` "just to have all the notes" and don't measure the actual network payload. The Sampler's pitch-stretching means you only need a sparse note grid (every 3rd–5th note), but this optimization is not obvious from the Sampler docs.

**How to avoid:**
- Use a pre-thinned set. The `tonejs-instruments` piano library uses one sample per ~3 notes (about 17 notes total for a 2-octave keyboard range) and totals under 2 MB for MP3. Use this as the baseline.
- For Salamander: use the Tone.js community's pre-processed sparse subset (available on GitHub) — approximately 24 samples × 2 velocities = ~4 MB in MP3. Do not use the raw SFZ pack.
- Measure bundle size with `du -sh public/samples/` before committing. Set a hard limit: piano ≤ 5 MB, guitar ≤ 3 MB, total ≤ 10 MB.
- Serve samples from `/public` (Vite static asset serving) — no CORS issues when same-origin. Only introduce a CDN if size forces it; CDN adds CORS configuration complexity.

**Warning signs:**
- `public/samples/` directory exceeds 10 MB.
- Vite build takes > 30 seconds (copying large assets).
- Vercel/Netlify deploy fails with "file too large" or quota errors.

**Spec coverage:**
- Spec §9 open items: "Exact Salamander note-grid subset to bundle vs. lazy-load." — **Spec flags this**. Gap: no hard MB budget specified. Set it in Phase 1.

**Phase to address:** Phase 1 research + SAMPLER-ENGINE phase.

---

### Pitfall 9: `Tone.Sampler` Lazy-Load Deadlock When `Tone.loaded()` Is Called Before AudioContext Is Running

**What goes wrong:**
If `loadInstrument()` is called on component mount (before the user clicks Play) and uses `await Tone.loaded()`, the promise may never resolve in some browser/mobile configurations because network fetch of audio buffers is gated behind the AudioContext being in `"running"` state on certain iOS versions. The hook silently hangs in `"loading"` state; the user sees a spinner forever.

**Why it happens:**
iOS Safari can defer `decodeAudioData` until the AudioContext is running. Since the AudioContext is still `"suspended"` at mount time, buffers fetch successfully over HTTP but fail to decode until after a user gesture. `Tone.loaded()` waits on `decodeAudioData` completion, so it never resolves.

**How to avoid:**
- Do not await `Tone.loaded()` at mount time. Use the `onload` callback approach instead, treating loading as a background operation.
- Set `status` to `"ready"` inside the `onload` callback — not awaiting `Tone.loaded()` globally.
- On iOS, sample URLs will begin decoding as soon as the AudioContext is running; the `onload` fires naturally after the first Play gesture. This matches the spec's constraint: "Sample preload must not block first paint."
- Alternative: construct the Sampler lazily (on first Play click) so load and AudioContext resume happen in the same gesture.

**Warning signs:**
- App shows "Loading..." spinner indefinitely on iOS before any button is pressed.
- `Tone.loaded()` never resolves in Safari until after Play is clicked.

**Spec coverage:**
- Spec constraints: "Sample preload must not block first paint — trainer route loads samples on first Play, not on app start." — **Spec partially covers this** by saying load on first Play. Gap: if the implementation pre-fetches on mount for UX performance, the deadlock can occur. Lazy construction is safest.

**Phase to address:** SAMPLER-ENGINE phase.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Copy full Salamander library to `/public` without thinning | No preprocessing step | 50–150 MB deploy, slow loads, quota issues | Never |
| Place `Tone.start()` in `loadInstrument` instead of play handler | Slightly simpler hook API | Silent audio on iOS/Safari | Never |
| Call `setState` directly in Transport callback instead of `Tone.getDraw()` | Fewer lines of code | Highlight fires in audio thread — wrong timing, React concurrent mode issues | Never |
| Use `sampler.loaded` boolean instead of `onload` callback | Simpler | Race condition on slow connections | Never for playback gating; fine for UI badge display |
| Store per-key stats instead of cross-key stats | Finer granularity | 12× data growth, complicates weak-chord query, breaks relative-pitch training goal | Never — spec explicitly excludes per-key tracking |
| Keep stats ring buffer > 20 entries | More accurate rolling average | localStorage growth; more exposures needed before weak-chord detection fires | Acceptable post-v1 as a configurable option |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Tone.Sampler + React hook | Constructing Sampler inside `useEffect` with no cleanup → multiple samplers accumulate on hot-reload | Return a cleanup function: `return () => { sampler.dispose() }` |
| Tone.Sampler + Tone.PolySynth | Starting both instruments simultaneously by sharing the same Transport start call | Guard with `if (activeInstrument === 'sampler')` before scheduling; the two hooks coexist but only one schedules at a time |
| Tone.Transport + instrument switch | Stopping transport, switching instrument, restarting — Transport retains scheduled events from the old instrument | Always call `Tone.getTransport().cancel()` or dispose the Part/Sequence before switching |
| Salamander samples + Vite | Placing raw `.wav` files in `/public` — Vite doesn't compress them, and large WAVs slow CI | Use pre-encoded `.mp3` files only; commit only the thinned sample set |
| localStorage + stats | Writing stats on every guess event | Write only on Next (round completion) — reduces write frequency from ~5×/round to 1×/round |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Creating a new `Tone.Sampler` instance every time the instrument selector changes | Short pause + audio glitch on instrument switch; memory climbs | Reuse or dispose-then-recreate with status tracking | Every instrument switch |
| Scheduling a `Tone.Part` with hundreds of events for a long session | CPU spike, scheduling jitter | Generate only the current round's events (2–8 chords max); dispose Part after each round | Rounds with many repeats or long sessions without disposal |
| Reading from localStorage on every render in the stats hook | jank on low-end devices if stats grow large | Read once on mount; use React state for in-session updates; write on round completion only | After ~500+ rounds of accumulated stats |
| Large number of simultaneous sample voices (piano chord = 6 notes × 8 chords in buffer) | Voice stealing, crackling | Use `sampler.releaseAll()` between rounds; keep chord voicings to ≤ 6 notes | Long sustained chords in rapid succession |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Recording a failed slot as "wrong" if the user requested Show Answer before guessing it | Stats punish users who just want to hear the answer — disincentivizes Show Answer usage | Only record outcomes for slots: locked-correct = true, never-correct-and-revealed = false. Slots that were locked correct before Show Answer remain counted as correct. (Spec §5 data flow covers this correctly.) |
| Resetting the entire toggled chord set when a user clicks a preset rung | User loses their custom toggles accidentally; rage quit | Default: replace-on-click for preset selection. Support modifier-key stack behavior per spec. Confirm with a visible "chord set replaced" indicator. |
| Adaptive weighting on by default | Users get stuck in a "weak chord hell" loop on first use before stats are meaningful | Default adaptive weighting OFF; expose it as an opt-in toggle only after the user has completed enough rounds for stats to be meaningful. Spec already defaults it off. |
| Transposing the key without transposing the tonic preview | Tonic preview plays in the old key; progression plays in new key — sounds like a wrong note | Tonic preview pitch must be recomputed from the round's resolved key, not from a stored pitch. `useSamplerEngine.playChord` must accept a key parameter. |
| Replay button that instantly replays without stopping the current playback | Current decay tail + new attack = doubled volume, clicks | `Replay` must call `sampler.releaseAll()` + 50 ms pause before restarting the transport. |
| Showing accumulated lifetime stats before minExposures threshold is met | Accurate-looking "100% on iim7b5" based on 1 play — misleads users | `weakChords()` already gates on `minExposures = 8`. Stats heatmap should visually gray out cells below threshold. |

---

## "Looks Done But Isn't" Checklist

- [ ] **AudioContext gate:** `Tone.context.state === "running"` verified in test after Play click — not just "no error thrown."
- [ ] **Sample loading:** Playwright test verifies Play button is disabled while `status === "loading"` and enabled after `status === "ready"`.
- [ ] **Instrument switch:** Switching from piano to guitar mid-session plays guitar sounds, not residual piano voices.
- [ ] **Transport cleanup:** After clicking Next multiple rounds, no accumulation of scheduled events; `Tone.getTransport().cancel()` called before each new round starts.
- [ ] **Inversion voicings:** Every returned pitch array from `voicings.ts` is strictly ascending — automated assertion in unit tests.
- [ ] **Enharmonic consistency:** `chordRootPitch` returns sharp-spelled strings in every key including F, Bb, Eb, Ab — unit-tested.
- [ ] **Stats persistence:** After reload, round count and weak-chord list match pre-reload state — Playwright step 6 in spec §8.2.
- [ ] **localStorage error surface:** Corrupt data in `jam-buddy.trainer.v1` → reset + console warning + no crash → UI continues working.
- [ ] **Show Answer scoring:** Slots that were locked correct before Show Answer are recorded as correct; only truly unguessed slots are recorded as false.
- [ ] **Bundle size:** `du -sh dist/` or `public/samples/` confirms audio assets ≤ 10 MB total before merge.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Wrong sample library licensed — must replace | HIGH | Audit `/public/samples/LICENSES.md` on discovery; swap to `tonejs-instruments` guitar (public domain); re-test voicing spot-checks since pitch names may differ |
| Inversion voicing bug discovered post-shipping | MEDIUM | Fix `voicings.ts` + add regression tests; old stats remain valid since stats are keyed on `(degree, quality, inversion)` not on pitch arrays |
| localStorage schema drift after v1 patch | LOW | Increment version key to `v2`; existing `persistence.ts` reset-on-mismatch handles it; users lose stats (acceptable per spec) |
| Sampler memory leak after many rounds | MEDIUM | Add `Part.dispose()` call in `useSamplerEngine` cleanup; reload clears all leaks as a stop-gap |
| Sample bundle too large for deploy | MEDIUM | Switch to pre-thinned MP3 set; re-test playback quality on all voicings |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| AudioContext suspended (P1) | SAMPLER-ENGINE | Manual: play on iOS Safari; check `Tone.context.state` after click |
| Sampler loaded race (P2) | SAMPLER-ENGINE | Unit: mock slow network; assert Play disabled during loading |
| Replay pop/double-trigger (P3) | ROUND-PLAYER | Manual: rapid Replay click; listen for doubled attack |
| Tone.Draw drift (P4) | SAMPLER-ENGINE | Manual: compare visual highlight timing to audible chord at 60 BPM |
| Inversion bass/octave boundary (P5) | VOICINGS | Unit: assert strictly-ascending pitch array for every inversion × quality |
| Enharmonic mismatch (P6) | CHORD-VOCAB | Unit: assert sharp-only output from `chordRootPitch` in flat-key keys |
| License trap (P7) | Phase 1 research | Review `LICENSES.md`; confirm CC0/public domain for both instruments |
| Bundle size (P8) | Phase 1 research + SAMPLER-ENGINE | `du -sh public/samples/` ≤ 10 MB |
| Lazy-load AudioContext deadlock (P9) | SAMPLER-ENGINE | Manual: open on iOS; observe no infinite spinner before Play |

---

## Sources

- [Tone.js Autoplay Wiki](https://github.com/Tonejs/Tone.js/wiki/Autoplay) — `Tone.start()` user gesture requirement
- [Tone.js issue #1178: Safari 16.3 suspended AudioContext](https://github.com/Tonejs/Tone.js/issues/1178)
- [Tone.js issue #518: Sampler fails to play on Safari](https://github.com/Tonejs/Tone.js/issues/518)
- [Tone.js issue #767: Better way to resume interrupted AudioContext](https://github.com/Tonejs/Tone.js/issues/767)
- [Tone.js issue #528: buffer is either not set or not loaded (React)](https://github.com/Tonejs/Tone.js/issues/528)
- [Tone.js issue #328: Sampler clicks on attack/release edges](https://github.com/Tonejs/Tone.js/issues/328)
- [Tone.js Performance Wiki](https://github.com/Tonejs/Tone.js/wiki/Performance) — lookAhead, latencyHint, Tone.Draw scheduling
- [Tone.Sampler docs v15](https://tonejs.github.io/docs/15.1.22/classes/Sampler.html) — `loaded` accessor, `onload` callback
- [Salamander Grand Piano — Internet Archive](https://archive.org/details/SalamanderGrandPianoV3) — CC BY 3.0 / public domain 2022
- [nbrosowsky/tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) — public domain sample sources, guitar coverage
- [MDN: Web Audio API Best Practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) — AudioContext lifecycle
- [Earslap: Browser Sound Engine Behind Touch Pianist](https://earslap.com/article/the-browser-sound-engine-behind-touch-pianist.html) — sample size budget for web piano
- [Tone.js issue #620: Memory leak from Tone.Player/Buffer not disposing](https://github.com/Tonejs/Tone.js/issues/620)

---
*Pitfalls research for: Tone.js + Tone.Sampler + browser ear-training (jam-buddy Chord Trainer)*
*Researched: 2026-04-25*
