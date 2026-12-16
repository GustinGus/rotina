-- Rotina: banco no Supabase. Cole tudo no SQL Editor e clique em Run (pode rodar de novo sem problema).

create table if not exists public.docs(
  path text primary key,               -- ex.: people/<id>, posts/<id>, data/users/<id>/private
  coll text not null,                  -- people | posts | together | duo | private
  owner uuid not null default auth.uid(),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists docs_coll on public.docs(coll);
alter table public.docs enable row level security;
alter table public.docs replica identity full;
-- projetos novos do Supabase não liberam a tabela sozinhos: libera só pra quem está logado
grant select, insert, update, delete on public.docs to authenticated;

drop policy if exists "ler" on public.docs;
drop policy if exists "criar" on public.docs;
drop policy if exists "editar" on public.docs;
drop policy if exists "apagar" on public.docs;

-- quem está logado lê o que é compartilhado; dinheiro e diário (private) só o dono
create policy "ler" on public.docs for select to authenticated
  using (coll in ('people','posts','together','duo') or owner = auth.uid());

-- cada um só cria a própria rotina e o próprio privado; mural, juntos e dupla são de todos
create policy "criar" on public.docs for insert to authenticated
  with check (owner = auth.uid() and (
    (coll = 'people'  and path = 'people/' || auth.uid()::text) or
    (coll = 'private' and path = 'data/users/' || auth.uid()::text || '/private') or
    (coll in ('posts','together','duo') and path like coll || '/%')));

create policy "editar" on public.docs for update to authenticated
  using (coll in ('posts','together','duo') or owner = auth.uid())
  with check (coll in ('posts','together','duo') or owner = auth.uid());

create policy "apagar" on public.docs for delete to authenticated
  using (coll in ('posts','together','duo') or owner = auth.uid());

-- tempo real (o app do outro atualiza sozinho)
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- fotos (capas e mural)
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
  on conflict (id) do nothing;
drop policy if exists "enviar fotos" on storage.objects;
create policy "enviar fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
