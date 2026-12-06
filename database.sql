-- Run once in Supabase Dashboard -> SQL Editor of a NEW demonstration project
-- (test data only; do not reuse the database of Practical Assignment 1).

create table public.categories (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) > 0)
);

-- One category has many tasks; every task belongs to exactly one category.
create table public.tasks (
  id bigint generated always as identity primary key,
  title text not null check (length(trim(title)) > 0),
  description text,
  completed boolean not null default false,
  category_id bigint not null references public.categories (id) on delete restrict
);

create index tasks_category_id_idx on public.tasks (category_id);

-- Privileges of the public (anon) role used by the publishable key
grant usage on schema public to anon;
grant select, insert on public.categories to anon;
grant select, insert, update, delete on public.tasks to anon;

-- Row Level Security: open demo access, limited to the operations the app needs
alter table public.categories enable row level security;
alter table public.tasks enable row level security;

create policy "demo read categories" on public.categories for select to anon using (true);
create policy "demo create categories" on public.categories for insert to anon with check (true);

create policy "demo read tasks" on public.tasks for select to anon using (true);
create policy "demo create tasks" on public.tasks for insert to anon with check (true);
create policy "demo update tasks" on public.tasks for update to anon using (true) with check (true);
create policy "demo delete tasks" on public.tasks for delete to anon using (true);
