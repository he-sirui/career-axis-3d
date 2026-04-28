-- Career Axis — Supabase schema + RLS policies
-- Apply this in a fresh Supabase project via the SQL editor.

-- ── Tables ───────────────────────────────────────────────────────────────

create table if not exists public.subjects (
  id             uuid primary key,
  canonical_name text not null,
  aliases        text[],
  tags           text[],
  created_at     timestamptz not null default now()
);

create table if not exists public.assessments (
  id                    uuid primary key,
  created_at            timestamptz not null default now(),
  source                text not null check (source in ('self','observer')),
  subject_id            uuid references public.subjects(id) on delete set null,
  observer_note         text,
  locale                text not null check (locale in ('en','zh')),
  questionnaire_version text not null,
  answers               jsonb not null,
  coords                jsonb not null,
  confidence            real not null
);

create index if not exists assessments_subject_idx on public.assessments (subject_id);
create index if not exists assessments_source_idx  on public.assessments (source);
create index if not exists assessments_created_idx on public.assessments (created_at desc);

-- ── Row-Level Security ───────────────────────────────────────────────────
-- Philosophy:
--   • Anyone with the anon key may INSERT/UPSERT (so survey respondents can
--     submit), and may SELECT the non-sensitive "public cloud" columns so the
--     3D scene can render a community-wide point cloud.
--   • observer_note and the raw answers JSON are NEVER returned to anon
--     clients. They are only visible when querying with a service_role key
--     (used only on the admin side, not shipped to the browser).

alter table public.subjects    enable row level security;
alter table public.assessments enable row level security;

-- Subjects: anon may insert + select canonical_name/id
drop policy if exists subjects_anon_select on public.subjects;
create policy subjects_anon_select
  on public.subjects for select
  to anon
  using (true);

drop policy if exists subjects_anon_insert on public.subjects;
create policy subjects_anon_insert
  on public.subjects for insert
  to anon
  with check (true);

drop policy if exists subjects_anon_update on public.subjects;
create policy subjects_anon_update
  on public.subjects for update
  to anon
  using (true)
  with check (true);

-- Assessments: anon may insert; selects limited to a view that strips
-- sensitive columns. Full reads require service_role.
drop policy if exists assessments_anon_insert on public.assessments;
create policy assessments_anon_insert
  on public.assessments for insert
  to anon
  with check (true);

drop policy if exists assessments_anon_update on public.assessments;
create policy assessments_anon_update
  on public.assessments for update
  to anon
  using (true)
  with check (true);

-- Public projection (no observer_note, no raw answers)
drop view if exists public.assessments_public;
create view public.assessments_public as
  select id, created_at, source, subject_id, locale,
         questionnaire_version, coords, confidence
  from public.assessments;

-- The view inherits the base table's RLS, but exposes only safe columns.
grant select on public.assessments_public to anon;

-- To read the raw table (observer_note etc.) you must use the service_role
-- key, which is expected to live only in the admin environment, never in the
-- shipped bundle.
