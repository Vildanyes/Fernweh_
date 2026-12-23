-- =====================================================================
-- Fernweh – Länderkarte: besuchte Länder, Wohnorte und Wunschliste
-- Nach 01_schema.sql im SQL Editor ausführen. (Kann erneut ausgeführt werden.)
-- =====================================================================
create table if not exists public.laender (
  nutzer_id uuid not null default auth.uid() references public.profile(id) on delete cascade,
  land text not null check (land ~ '^[A-Z]{3}$'),           -- Ländercode, z. B. PRT oder TUR
  art text not null check (art in ('besucht', 'gelebt', 'wunsch')),
  erstellt timestamptz not null default now(),
  primary key (nutzer_id, land)                              -- pro Land nur ein Eintrag
);

alter table public.laender enable row level security;

-- Die Länderkarte ist Teil des öffentlichen Profils
drop policy if exists "Länder lesen" on public.laender;
create policy "Länder lesen" on public.laender for select using (true);
-- Jede Person bearbeitet nur ihre eigene Karte
drop policy if exists "Eigene Länder anlegen" on public.laender;
create policy "Eigene Länder anlegen" on public.laender for insert to authenticated with check (nutzer_id = auth.uid());
drop policy if exists "Eigene Länder ändern" on public.laender;
create policy "Eigene Länder ändern" on public.laender for update to authenticated using (nutzer_id = auth.uid()) with check (nutzer_id = auth.uid());
drop policy if exists "Eigene Länder löschen" on public.laender;
create policy "Eigene Länder löschen" on public.laender for delete to authenticated using (nutzer_id = auth.uid());

grant select on public.laender to anon, authenticated;
grant insert, update, delete on public.laender to authenticated;
