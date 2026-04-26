# Feature Research

**Domain:** Chord recognition / ear-training trainer (web app)
**Researched:** 2026-04-25
**Confidence:** MEDIUM — competitor landscape drawn from WebSearch + direct page fetches; pedagogical claims corroborated by multiple sources but not academic papers.

---

## Competitive Landscape Surveyed

| Product | Type | Key differentiator |
|---------|------|--------------------|
| TonedEar (tonedear.com) | Free web app | Chord + progression exercises, per-chord accuracy stats, tempo control |
| EarMaster | Desktop + mobile, freemium | AI-adaptive curriculum, 4000+ exercises, MIDI + mic input |
| Chord Crush (Hooktheory) | Web + mobile, freemium | Real-song progressions, fill-in-the-blank drag UI, progressive preview removal |
| Functional Ear Trainer | Mobile, free | Tonal context (key-establishing cadence then single note), relative-pitch focus |
| Tenuto (musictheory.net) | iOS, one-time purchase | 24 highly-customizable classical exercises, keyboard/staff visual interface |
| Teoria.com | Free web app | Classical harmony exercises, harmonic analysis including secondary dominants |
| Chord X | Mobile, subscription | Guitar-focused, adaptive difficulty, custom level design |
| Trill | Mobile, freemium | Gamified XP/gems/badges, daily quests |

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features expected by anyone who has used a chord-recognition tool. Missing any of these will make the product feel incomplete or broken.

| Feature | Why Expected | Complexity | Spec Status | Notes |
|---------|--------------|------------|-------------|-------|
| Tonal context before each round | Every functional ear-training product establishes the key before posing a question; without it, chords are unanchored and unrecognizable as functional harmony | LOW | **COVERED** — tonic preview (off / root / 1-3-5 chord) in RoundControls | TonedEar uses chord progressions as context; Functional Ear Trainer uses a 4-bar cadence; Chord Crush uses the full song context |
| Chord playback on demand (replay) | Users must be able to re-hear; no re-listen = broken training tool | LOW | **COVERED** — unlimited Replay, never penalized | Universal across all surveyed products |
| Unlimited self-paced reps with no daily cap | Any limit here is the #1 user frustration in competitor reviews; practice tools should never gate reps | LOW | **COVERED** — open-ended session, no cap | Daily limits (Chord Crush's 5 free puzzles/day) are the most-cited complaint |
| Per-chord accuracy tracking | Users need to see which chords they miss; blind practice without stats loses the signal for improvement | MEDIUM | **COVERED** — 20-entry rolling window per (degree, quality, inversion) | TonedEar, EarMaster, and Chord Crush all show per-chord accuracy |
| Selectable chord vocabulary | Different learners are at different stages; a beginner only needs triads, an advanced user wants 9ths and inversions | MEDIUM | **COVERED** — per-chord toggle grid with quality + inversion sub-toggles | All surveyed products offer vocabulary filtering |
| Correct answer feedback after guessing | Users must learn from wrong guesses; showing the answer is table stakes | LOW | **COVERED** — FeedbackPanel + Show Answer reveals unguessed slots | EarMaster, TonedEar, Chord Crush all do this |
| Replay of correct progression highlighted in time | After reveal, hearing the correct progression with chord names highlighted is how the pattern encodes | MEDIUM | **COVERED** — FeedbackPanel plays progression with per-chord highlighting | Chord Crush does this during level reveal |
| Configurable tempo | Slower tempo = easier; letting the user control it is standard | LOW | **COVERED** — tempo slider in RoundControls | TonedEar offers fast/medium/slow; EarMaster configurable |
| Persistent settings between sessions | Having to re-configure every visit destroys flow | LOW | **COVERED** — versioned localStorage for TrainerPrefs | Universal; no surveyed product resets settings on reload |
| Progression-length control | Single-chord identification is a different skill from 4-chord progression recognition; length control supports both | LOW | **COVERED** — 2–8 chord slider | TonedEar supports variable progression length |
| Preset chord sets / difficulty levels | Beginners need curated starting points; power users need a path to harder material | MEDIUM | **COVERED** — 12-rung ladder plus Custom and Drill Weak | EarMaster has structured curriculum; Chord Crush has Level Up mode; TonedEar has Simple/All Triads/Sevenths presets |
| Multiple instrument sounds | Piano is default; guitar-flavored recognition is distinct because of voicing timbre | MEDIUM | **COVERED** — piano (Salamander) + guitar (useSamplerEngine) | Chord Crush offers multiple instrument patches; EarMaster supports MIDI instruments |

**Gap check result: All 12 table-stakes features are covered by the spec.** No gaps found.

---

### Differentiators (Competitive Advantage)

Features present in some products but not universal — they create a meaningfully better experience where they exist.

| Feature | Value Proposition | Complexity | Spec Status | Recommendation |
|---------|-------------------|------------|-------------|----------------|
| Borrowed chords + secondary dominants in vocabulary | Competitors top out at diatonic triads/sevenths; bVI, bVII, V/V are the chords that define modern pop and jazz | HIGH (vocab + voicings) | **COVERED** — flat/sharp Roman numerals, secondary dominants in chordVocab.ts | In scope; keep |
| Inversions as first-class drillable items | TonedEar and EarMaster support inversions but they're typically an afterthought; the spec's per-inversion toggle and stats tracking is more fine-grained than any surveyed product | HIGH (voicings layer) | **COVERED** — (degree, quality, inversion) as the stat key; guitar idiomatic recipes per inversion | In scope; keep |
| Adaptive weak-chord weighting (opt-in) | EarMaster does automatic AI adaptation; Chord Crush adapts via rating. The spec exposes this as user-controlled bias (not forced) — the most ergonomic design found in research | LOW (roundEngine bias) | **COVERED** — adaptive weighting toggle, off by default | In scope; keep — the "off by default" design is the differentiator vs. forced adaptation |
| "Drill weak chords" computed preset | Dynamically-generated drill set from stats is not present in any surveyed product — they all require manual configuration | LOW (stats query) | **COVERED** — `★ Drill weak chords` preset computed from weakChords() | In scope; keep |
| 12-rung progressive preset ladder with visual "new chord" highlights | No competitor offers a curated pedagogical ladder from Pop Foundations through Modal Color; most offer 3–4 coarse difficulty settings | LOW (data; UI is harder) | **COVERED** — 12 presets, newly-introduced chords highlighted per rung | In scope; keep |
| Start-on-tonic toggle | No surveyed product offers this; it is a recognized pedagogical device for anchoring functional hearing | LOW (roundEngine) | **COVERED** — startOnTonic toggle in RoundControls | In scope; keep |
| Key-agnostic stats (cross-key aggregation) | Most products either lock to one key (TonedEar's "fixed root") or track per-key (which fragments data). Key-agnostic relative-pitch tracking is the right model for functional hearing and is absent in competitors | LOW (stats design) | **COVERED** — model explicitly key-agnostic; V7 is V7 regardless of key | In scope; keep |
| Real instrument samples (not PolySynth) | Tone.PolySynth triangle waves don't train real-instrument recognition; sample-based audio with piano and guitar timbre is a quality differentiator vs. web apps that use synth | MEDIUM (Tone.Sampler + assets) | **COVERED** — Salamander Grand Piano + guitar sampler | In scope; keep |

**Possible additions the spec does not currently include:**

| Feature | Value Proposition | Complexity | Recommendation |
|---------|-------------------|------------|----------------|
| Keyboard shortcuts for answer grid | Chord Crush removes chord previews as you level up; keyboard shortcuts accelerate guessing and reduce cognitive overhead on the UI | LOW | **Consider for v1** — low complexity, improves ergonomics, spec mentions it as an open item for Replay only |
| "Hear individual notes" playback mode | TonedEar lets you hear each note of a chord individually, which helps learners identify voicings | LOW | **Defer to v1.x** — useful but not blocking; arpeggiation is a separate learning mode |
| Configurable cadential context (not just tonic) | Functional Ear Trainer uses a full 4-bar I–IV–I–V cadence before each question; the spec's 1-3-5 chord is simpler but less anchoring for absolute beginners | MEDIUM | **Defer to v1.x** — current tonic preview options cover the common case |
| Custom user-named presets | Chord Crush's Customize mode is a frequently-used power feature | LOW–MEDIUM | **Already explicitly deferred to post-v1 in spec** — correct call |

---

### Anti-Features (Deliberately Avoid)

Features that ear-training apps commonly include that cause user frustration, create perverse incentives, or don't serve the core learning goal.

| Anti-Feature | Why Requested | Why Problematic | Alternative |
|--------------|---------------|-----------------|-------------|
| Daily practice limits / rate gating | "Creates habit" or drives subscriptions | #1 complaint in competitor reviews; gates the core value; destroys flow for motivated users who want more reps | Unlimited reps, no daily cap — already the spec's model |
| Punitive streaks (lose streak = punishment) | Duolingo popularized; creates engagement metric | Penalizes real life (travel, illness); induces anxiety rather than intrinsic motivation; research shows streaks motivate engagement at the cost of actual learning quality | Track consistency without penalties — streaks can be informational but not penalizing |
| Gamified XP / leveling / badges | Makes it "fun" | Extrinsic rewards displace intrinsic motivation for skill-building; users optimize for points rather than understanding; adds UI surface area with no pedagogical value | Per-chord accuracy heatmap is a more honest signal — already the spec's model |
| Forced curriculum progression (locked levels) | Provides structure | Blocks users from drilling a specific chord they're preparing for; musicians have specific goals, not a general curriculum | Presets as suggestions, not gates — already the spec's model |
| Automatic forced key transposition (no fixed-key option) | Trains "real" relative pitch | Multiple sources confirm that starting in a fixed key is faster for foundational relative-pitch training; random key should be opt-in | Fixed-C default with optional random-per-round — already the spec's model |
| SRS ease factors + due-date scheduling | Proven effective for vocabulary (Anki) | Chord recognition is motor/perceptual, not declarative memory; due-dates create obligation rather than self-paced flow; adds a scheduler engine with significant complexity | Rolling-window accuracy is sufficient signal — already the spec's out-of-scope decision |
| Paywall on core drill functionality | Monetization | Kills the use case; this is a personal tool with no monetization goal | N/A — personal app, no paywall consideration needed |
| Strict turn-based "wrong answer = round fails" | Creates clarity | Chord recognition takes repeated hearings to resolve; ending the round on wrong answers eliminates the replay loop that is the core learning mechanism | Ephemeral feedback without ending the round — already the spec's model |

---

## Feature Dependencies

```
Chord Vocabulary (chordVocab.ts)
    └──required by──> Voicings (voicings.ts)
    └──required by──> Presets (presets.ts)
    └──required by──> Round Engine (roundEngine.ts)
    └──required by──> Stats (stats.ts)
    └──required by──> Answer Grid (AnswerGrid.tsx)

Sampler Engine (useSamplerEngine.ts)
    └──required by──> Round Player (playback)
    └──required by──> Feedback Panel (post-reveal replay)

Stats (stats.ts)
    └──required by──> "Drill Weak Chords" preset (computed at runtime)
    └──required by──> Adaptive weighting in Round Engine
    └──required by──> Stats View (heatmap)

Presets (presets.ts)
    └──enhances──> Chord Set Panel (one-click application)

Chord Set Panel (toggled set)
    └──required by──> Round Engine (chord pool for generation)
    └──required by──> Answer Grid (button set mirrors toggled set)

Tonic Preview (RoundControls)
    └──enhances──> Round Player (plays preview before progression)
```

### Dependency Notes

- **Stats requires Chord Vocabulary:** The stat key is `(degree, quality, inversion)` — can't store stats without the stable chord key.
- **Adaptive weighting requires Stats:** `weakChords()` must have `minExposures` data before it can return meaningful results; early sessions will have empty adaptive bias regardless of toggle state.
- **Answer Grid and Chord Set Panel are coupled:** The grid must mirror the toggled set exactly — changes to the toggle panel must update the grid in the same render cycle.
- **Sampler Engine is independent of PolySynth:** They coexist because only one mode is ever active; no coordination needed beyond not fighting over `Tone.getTransport()`.

---

## MVP Definition

### Launch With (v1)

The entire spec is v1. Every requirement in the Active list is load-bearing for the training loop. No further cuts are recommended — the spec has already been appropriately scoped.

- **Non-negotiable core loop:** Chord vocab + voicings + sampler engine + round engine + answer grid + feedback panel
- **Non-negotiable configuration:** Chord set panel + presets + round controls (tonic preview, key mode, tempo, length, instrument)
- **Non-negotiable persistence:** Stats + TrainerPrefs in versioned localStorage
- **Non-negotiable observability:** Stats view (heatmap + weak chords list)

### Add After Validation (v1.x)

- **Keyboard shortcuts for answer grid** (spec notes this as open for Replay; extend to all answer buttons) — LOW complexity, high ergonomic value, good first post-launch addition
- **Arpeggiation / "hear individual notes" mode** — pedagogical value for voicing identification; LOW complexity on top of existing sampler
- **Richer cadential context option** (full I–IV–I–V before each round, as an alternative to root-only or 1-3-5 tonic preview) — MEDIUM complexity; addresses absolute-beginner use case

### Future Consideration (v2+)

- **Custom user-named persistent presets** — already explicitly deferred; low risk to defer further
- **Multi-device cloud sync** — already out of scope; no backend at v1
- **Melodic dictation / interval / scale modes** — already out of scope; separate product surface
- **MIDI input for answering** — EarMaster supports this; useful for keyboard players; out of scope at v1

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Core training loop (vocab + sampler + round engine + answer grid) | HIGH | HIGH | P1 |
| Chord set panel + presets | HIGH | MEDIUM | P1 |
| Tonic preview | HIGH | LOW | P1 |
| Per-chord stats + persistence | HIGH | MEDIUM | P1 |
| Feedback panel with timed replay | HIGH | MEDIUM | P1 |
| Stats view (heatmap + weak list) | HIGH | LOW | P1 |
| "Drill weak chords" computed preset | HIGH | LOW | P1 |
| Adaptive weighting toggle | MEDIUM | LOW | P1 |
| Guitar instrument option | MEDIUM | MEDIUM | P1 |
| Keyboard shortcuts for answer grid | MEDIUM | LOW | P2 |
| Arpeggiation / hear individual notes | LOW | LOW | P2 |
| Richer cadential context (full cadence) | LOW | MEDIUM | P3 |
| Custom named presets | MEDIUM | MEDIUM | P3 |

---

## Competitor Feature Analysis

| Feature | TonedEar | EarMaster | Chord Crush | Our Approach |
|---------|----------|-----------|-------------|--------------|
| Tonic/key context before question | Progression context, optional fixed key | Yes, configurable | Full song provides context | Root / 1-3-5 preview, configurable — more explicit than Chord Crush, simpler than EarMaster's curriculum |
| Chord vocabulary depth | Triads + 7ths, basic inversions | Triads, 7ths, extended, inversions | Triads, 7ths, suspensions, borrowed, extensions | Triads + 7ths + 9/13 + sus + add + borrowed + secondary dominants + inversions — deepest surveyed |
| Progression vs. single-chord recognition | Both (separate exercises) | Both | Progressions only | Progressions (2–8 chords); single chord is a 1-chord progression — unified |
| Answer mechanics | Click correct button | Click correct button | Drag chord into slot | Click in order; wrong guess = ephemeral feedback, keep trying — most forgiving design surveyed |
| Adaptive difficulty | Per-chord error tracking, no forced adaptation | AI adapts curriculum automatically | Rating-based puzzle selection | Opt-in bias toward weak chords; user retains full control — more ergonomic than EarMaster |
| Scoring / persistence | Session accuracy table | Cumulative score across sessions | Numerical rating (Elo-like) | Rolling 20-entry window per chord key; no Elo, no global score |
| Preset vocabulary levels | 3 coarse presets | Structured curriculum (not presets) | Customize mode (paid) | 12-rung ladder, computed weak-chord preset, custom sandbox |
| Real instrument samples | Synth | MIDI / sampled instruments | Multiple professional patches | Salamander Grand Piano + guitar samples — comparable to Chord Crush |
| Inversions as drillable items | Toggle per inversion type | Supported in exercises | Supported with paid Customize | Per-inversion sub-toggle + per-inversion stats key — most granular surveyed |
| Daily limits | None (free) | None (desktop) | 5 puzzles/day free | None — unlimited |
| Gamification | None | Scores/progress tracking | Rating system, levels | None — accuracy heatmap only |

---

## Sources

- [TonedEar Chord Identification](https://tonedear.com/ear-training/chord-identification) — fetched directly; HIGH confidence on feature set
- [TonedEar Chord Progressions](https://tonedear.com/ear-training/chord-progressions) — fetched directly; HIGH confidence on feature set
- [EarMaster product page](https://www.earmaster.com/products/ear-training-sight-singing/earmaster-software.html) — WebSearch; MEDIUM confidence
- [Chord Crush by Hooktheory](https://www.hooktheory.com/chord-crush) — WebSearch + blog; MEDIUM confidence
- [Chord Crush User Guide](https://www.hooktheory.com/support/chordcrush) — WebSearch; MEDIUM confidence
- [Functional Ear Trainer (Advancing Musician)](https://advancingmusician.com/functional-ear-training/) — WebSearch; MEDIUM confidence
- [Tenuto by musictheory.net](https://www.musictheory.net/products/tenuto) — WebSearch; MEDIUM confidence
- [Teoria.com exercises](https://www.teoria.com/en/exercises/) — WebSearch; MEDIUM confidence
- [Best Ear Training Apps 2026 (Sonofield)](https://sonofield.com/blog/best-ear-training-apps-2026) — WebSearch; LOW confidence (editorial review)
- [Fixed Key Learning Explained (The Musical Ear)](https://www.themusicalear.com/fixed-key-learning-explained/) — WebSearch; MEDIUM confidence on pedagogy
- [Chord Ear Training (Use Your Ear)](https://www.useyourear.com/chord-ear-training) — WebSearch; MEDIUM confidence on pedagogy
- [Chord Inversion Ear Training (GuitarOrb)](https://www.guitarorb.com/chord-inversion-ear-training) — WebSearch; LOW confidence

---

*Feature research for: Chord recognition / ear-training trainer*
*Researched: 2026-04-25*
