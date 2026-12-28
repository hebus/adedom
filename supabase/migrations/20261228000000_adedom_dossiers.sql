-- App adédom : objets préfixés « adedom_ », rien d'autre n'est modifié dans le projet.
begin;

-- Liste blanche : le projet autorise l'inscription libre et les connexions anonymes,
-- « authenticated » ne suffit donc pas à désigner un intervenant.
create table public.adedom_intervenants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.adedom_dossiers (
  id uuid primary key,
  data jsonb not null,
  version integer not null default 1,
  conflict_of uuid,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.adedom_stamp() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.version := old.version + 1;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;

create trigger adedom_stamp before insert or update on public.adedom_dossiers
for each row execute function public.adedom_stamp();

alter table public.adedom_intervenants enable row level security;
alter table public.adedom_dossiers enable row level security;

revoke all on public.adedom_intervenants, public.adedom_dossiers from anon, authenticated;
grant select on public.adedom_intervenants to authenticated;
grant select, insert, update on public.adedom_dossiers to authenticated;

create policy "intervenant : voir sa propre inscription" on public.adedom_intervenants
for select to authenticated using (user_id = (select auth.uid()));

create policy "intervenants : lire les dossiers" on public.adedom_dossiers
for select to authenticated
using (exists (select 1 from public.adedom_intervenants i where i.user_id = (select auth.uid())));

create policy "intervenants : créer des dossiers" on public.adedom_dossiers
for insert to authenticated
with check (exists (select 1 from public.adedom_intervenants i where i.user_id = (select auth.uid())));

create policy "intervenants : modifier les dossiers" on public.adedom_dossiers
for update to authenticated
using (exists (select 1 from public.adedom_intervenants i where i.user_id = (select auth.uid())))
with check (exists (select 1 from public.adedom_intervenants i where i.user_id = (select auth.uid())));

commit;
