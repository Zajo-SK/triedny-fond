-- Triedny fond: schema. Single-user app: sign-ups are disabled in Supabase Auth,
-- so "authenticated" == the owner. RLS denies everything to anonymous clients.

create table funds (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null
);

create table students (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  archived boolean not null default false
);

create table collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  cents_per_child integer not null check (cents_per_child > 0),
  fund_id uuid not null references funds(id),
  closed_at date
);

create table collection_students (
  collection_id uuid not null references collections(id) on delete cascade,
  student_id uuid not null references students(id),
  primary key (collection_id, student_id)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references funds(id),
  kind text not null check (kind in ('income', 'expense')),
  cents integer not null check (cents > 0),
  date date not null,
  description text not null default '',
  student_id uuid references students(id),
  collection_id uuid references collections(id),
  source text not null check (source in ('payment', 'manual', 'transfer')),
  transfer_id uuid,
  created_at timestamptz not null default now()
);

-- A student can have at most one payment per collection (protects against double clicks).
create unique index one_payment_per_student
  on transactions (collection_id, student_id) where source = 'payment';

create table receipts (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references transactions(id) on delete cascade,
  storage_path text not null
);

-- Payments cannot be added/removed once the collection is closed.
create function guard_closed_collection() returns trigger language plpgsql as $$
declare r transactions;
begin
  r := coalesce(old, new);
  if r.source = 'payment' and exists (
    select 1 from collections where id = r.collection_id and closed_at is not null
  ) then
    raise exception 'collection-closed';
  end if;
  return coalesce(new, old);
end $$;

create trigger trg_guard_closed
  before insert or delete on transactions
  for each row execute function guard_closed_collection();

-- Atomically closes a collection and (optionally) writes a linked transfer pair.
create function close_collection(p_collection uuid, p_to_fund uuid, p_cents integer, p_date date)
returns void language plpgsql as $$
declare c collections; collected integer; spent integer; surplus integer; tid uuid := gen_random_uuid();
begin
  select * into c from collections where id = p_collection for update;
  if not found then raise exception 'not-found'; end if;
  if c.closed_at is not null then raise exception 'already-closed'; end if;
  if p_to_fund is not null then
    if p_to_fund = c.fund_id then raise exception 'same-fund'; end if;
    select coalesce(sum(cents), 0) into collected from transactions
      where collection_id = p_collection and source = 'payment' and kind = 'income';
    select coalesce(sum(cents), 0) into spent from transactions
      where collection_id = p_collection and source <> 'transfer' and kind = 'expense';
    surplus := collected - spent;
    if p_cents is null or p_cents <= 0 or p_cents > surplus then raise exception 'invalid-amount'; end if;
    insert into transactions (fund_id, kind, cents, date, description, collection_id, source, transfer_id)
    values
      (c.fund_id, 'expense', p_cents, p_date, 'Presun zo zbierky ' || c.name, p_collection, 'transfer', tid),
      (p_to_fund, 'income', p_cents, p_date, 'Presun zo zbierky ' || c.name, p_collection, 'transfer', tid);
  end if;
  update collections set closed_at = p_date where id = p_collection;
end $$;

-- Row level security: only signed-in users (the single owner) may do anything.
alter table funds enable row level security;
alter table students enable row level security;
alter table collections enable row level security;
alter table collection_students enable row level security;
alter table transactions enable row level security;
alter table receipts enable row level security;

create policy owner_all on funds for all to authenticated using (true) with check (true);
create policy owner_all on students for all to authenticated using (true) with check (true);
create policy owner_all on collections for all to authenticated using (true) with check (true);
create policy owner_all on collection_students for all to authenticated using (true) with check (true);
create policy owner_all on transactions for all to authenticated using (true) with check (true);
create policy owner_all on receipts for all to authenticated using (true) with check (true);

insert into funds (name, sort) values ('Tr. fond', 1), ('Terénne dni', 2);

-- Private bucket for receipt photos.
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false);
create policy receipts_owner on storage.objects for all to authenticated
  using (bucket_id = 'receipts') with check (bucket_id = 'receipts');

-- API access: only the signed-in owner (role "authenticated"); anonymous gets nothing.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function close_collection(uuid, uuid, integer, date) to authenticated;
