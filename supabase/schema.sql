-- ============================================================================
-- GÂTÉS AWARDS 2026 — SCHÉMA SUPABASE (VOTES + CONTRÔLE DE RÉVÉLATION)
-- Copiez-collez ce script dans SQL Editor sur https://supabase.com et cliquez Run
-- ============================================================================

-- 1. Table principale des bulletins (1 seul bulletin autorisé par voter_id)
create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  voter_id text not null unique,
  voter_name text not null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Index rapide sur voter_id (déjà garanti unique) et created_at
create index if not exists idx_votes_created_at on public.votes (created_at asc);

-- 2. Table des paramètres de la cérémonie (interrupteur "Ouvrir les résultats au public")
create table if not exists public.ceremony_settings (
  key text primary key,
  value jsonb not null default 'false'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.ceremony_settings (key, value)
values ('results_revealed', 'false'::jsonb)
on conflict (key) do nothing;

-- 3. Activation de Row Level Security (RLS) avec politiques pour le site statique
alter table public.votes enable row level security;
alter table public.ceremony_settings enable row level security;

-- Lecture publique des votes (nécessaire pour anti-doublon, suivi admin et résultats)
drop policy if exists "Allow public read votes" on public.votes;
create policy "Allow public read votes"
  on public.votes for select
  using (true);

-- Insertion d'un bulletin (la contrainte UNIQUE sur voter_id bloque tout doublon côté serveur)
drop policy if exists "Allow public insert votes" on public.votes;
create policy "Allow public insert votes"
  on public.votes for insert
  with check (char_length(trim(voter_id)) > 0 and char_length(trim(voter_name)) > 0);

-- Suppression autorisée (utilisée par le panneau Organisateur pour réinitialiser un vote de test)
drop policy if exists "Allow admin delete votes" on public.votes;
create policy "Allow admin delete votes"
  on public.votes for delete
  using (true);

-- Lecture et mise à jour des paramètres de cérémonie
drop policy if exists "Allow public read settings" on public.ceremony_settings;
create policy "Allow public read settings"
  on public.ceremony_settings for select
  using (true);

drop policy if exists "Allow admin upsert settings" on public.ceremony_settings;
create policy "Allow admin upsert settings"
  on public.ceremony_settings for insert
  with check (true);

drop policy if exists "Allow admin update settings" on public.ceremony_settings;
create policy "Allow admin update settings"
  on public.ceremony_settings for update
  using (true)
  with check (true);

-- 4. Table des sessions votants (code secret hashé SHA-256 + brouillon multi-appareils)
create table if not exists public.voter_sessions (
  voter_id text primary key,
  voter_name text not null,
  passcode_hash text not null,
  current_step integer not null default 0,
  answers jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.voter_sessions enable row level security;

drop policy if exists "Allow public read voter_sessions" on public.voter_sessions;
create policy "Allow public read voter_sessions"
  on public.voter_sessions for select
  using (true);

drop policy if exists "Allow public upsert voter_sessions" on public.voter_sessions;
create policy "Allow public upsert voter_sessions"
  on public.voter_sessions for insert
  with check (char_length(trim(voter_id)) > 0 and char_length(trim(passcode_hash)) > 0);

drop policy if exists "Allow public update voter_sessions" on public.voter_sessions;
create policy "Allow public update voter_sessions"
  on public.voter_sessions for update
  using (true)
  with check (true);

drop policy if exists "Allow admin delete voter_sessions" on public.voter_sessions;
create policy "Allow admin delete voter_sessions"
  on public.voter_sessions for delete
  using (true);

-- 5. Droits SQL explicites pour les rôles anon & authenticated (requis avec les clés sb_publishable_)
grant usage on schema public to anon, authenticated;
grant select, insert, delete on table public.votes to anon, authenticated;
grant select, insert, update on table public.ceremony_settings to anon, authenticated;
grant select, insert, update, delete on table public.voter_sessions to anon, authenticated;
