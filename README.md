# Career Axis 3D

A three-dimensional workplace-personality survey that places each respondent on the axes of **Competence**, **Compliance**, and **Authenticity** — the last of which encodes the tension between how a person behaves and how they *say* they behave.

## What's inside

- `~18`-question survey (6 seed questions in `v1`, all five question types) with parallel **self** and **observer** forms
- Quantitative scoring into `[-1, 1]³` with a fused authenticity z-axis (probe-pair inconsistency, scenario↔likert divergence, social desirability)
- `@react-three/fiber` 3D result visualization — own result highlighted with dashed projection shadows, historic points rendered as solid spheres (self) or rings (observer)
- Admin dashboard with PIN gate, subject merge tool, JSON export/import
- IndexedDB (Dexie) local storage with a `Repository` abstraction ready to plug in Supabase
- Bilingual UI (English / 中文), light/dark theme
- Strict TypeScript, Biome, Vitest suite

## Commands

```bash
pnpm install
pnpm dev           # http://localhost:5173
pnpm build         # tsc -b && vite build
pnpm test:run      # Vitest
pnpm check         # Biome (format + lint)
```

## Routes

| Route | Purpose |
|---|---|
| `/` | Landing + start CTA |
| `/assessment` | Self-assessment flow |
| `/result/:id` | Score card + octant label + interactive 3D scene |
| `/observer` | Observer-mode assessment (private URL) |
| `/observer/result/:id` | Observer result (ring point) |
| `/admin` | PIN-gated dashboard: subject list, detail drawer, merge, export/import |
| `/settings` | Language & theme |

## Architecture

```
src/
├── routes/                 # page-level React Router components
├── components/
│   ├── layout/             # AppShell, TopBar, Lang & theme togglers
│   ├── assessment/         # IntroStep, QuestionCard, SubjectCombobox, flow
│   ├── result/             # ScoreCard, QuadrantCard
│   ├── scene/              # three.js Scene, axes, octant grid, data points,
│   │                       # ResultPoint (focal, animated), MiniProjections (2D)
│   ├── admin/              # AdminGate (PIN), SubjectList, SubjectDetail, DataActions
│   └── ui/                 # Button, Progress (primitives)
├── content/
│   ├── questions.ts        # question bank (self+observer variants, axis_weights)
│   └── octants.ts          # labels + descriptions for the 8 octants
├── scoring/
│   ├── score.ts            # scoreAnswers(questionnaire, answers, source)
│   └── aggregate.ts        # summarizeGroup, summarizeAll, selfOtherAgreementZ
├── db/
│   ├── schema.ts           # Subject, Assessment, Summary types
│   ├── local.ts            # Dexie-backed LocalRepository + fuzzy search
│   ├── repository.ts       # HybridRepository = interface Phase 6b will extend
│   └── adminAuth.ts        # PIN hash + session guard
├── store/                  # Zustand store for assessment flow state
├── hooks/                  # useAssessment, useTheme
├── i18n/                   # en.ts, zh.ts
├── lib/                    # cn, uuid, fuzzy (Jaro-Winkler + normalization)
└── styles/globals.css      # Tailwind 4 (CSS-first) + CSS variables
```

### The authenticity z-axis

Nobody admits to performing. Instead we triangulate:

1. **Probe-pair agreement** — answers to two questions designed to correlate. Disagreement is evidence of a split self-image.
2. **Scenario↔Likert divergence** — "what you claim" vs "what you'd actually do".
3. **Social desirability** — heavy use of extreme-positive Likert responses.

Combined by:

```
z = 0.4·implicit + 0.3·probe + 0.2·divergence + 0.1·desirability
```

For subjects with ≥2 measurements we also subtract a dispersion penalty
`z_adj = z − 0.3·normalize(dispersion3D)`, and for subjects with both self and observer summaries we compute an `agreement_z` in the admin view.

### Parallel forms (self vs observer)

The same 18 constructs are measured through two side-by-side phrasings:

| Self | Observer |
|---|---|
| "I can independently judge…" | "They can independently judge… (from what you've seen)" |
| "You would…" | "Based on what you've seen, they…" |

Same `axis_weights`, different default question-type mix (observer favours behaviour/scenario over internal Likert). Scored separately (each normalizes against its own theoretical max). Reported side-by-side in the admin view; distance between the two summaries is itself a strong authenticity signal.

### Privacy model

- Self/observer assessments persist to IndexedDB.
- `observerNote` is marked private — only surfaced behind the PIN gate.
- No network traffic in the current build. Phase 6b will add a `RemoteRepository` that writes through Supabase with RLS policies that match this same privacy partition.

## Supabase (optional cloud sync)

The app runs local-only by default. To enable cloud sync so multiple respondents feed the same admin dashboard:

1. Create a Supabase project at https://supabase.com
2. In the SQL editor, paste and run `supabase/schema.sql` (creates tables + RLS policies + the `assessments_public` view)
3. Copy `.env.example` to `.env.local` and set:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key-from-project-settings>
```

4. Restart `pnpm dev`. The admin header will show a cloud badge with the pending-sync count. Writes now double-write to local + Supabase; failed writes retry from the sync queue on next app load.

**Privacy model**
- `anon` role may INSERT assessments and SELECT from `assessments_public` (no `observer_note`, no raw `answers`)
- Full reads require the `service_role` key, which is **not** shipped to the client — keep it for a future server-side admin-only endpoint
- IndexedDB remains the source of truth locally; Supabase is the merge/viewer surface

## Future polish

- Raw-vs-summary toggle already lives in admin; time-ordered trajectory lines still TODO
- Touch-gesture pinch hint on mobile result scene
