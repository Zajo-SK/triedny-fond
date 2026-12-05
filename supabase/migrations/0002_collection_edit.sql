-- Editing and deleting collections: rules enforced in the database, not only in the UI.
-- Also: creation time, so the home screen can show the newest open collection.

alter table collections add column created_at timestamptz not null default now();

create function guard_collection_update() returns trigger language plpgsql as $$
begin
  if old.closed_at is not null then raise exception 'collection-closed'; end if;
  if (new.cents_per_child <> old.cents_per_child or new.fund_id <> old.fund_id)
     and exists (select 1 from transactions where collection_id = old.id and source = 'payment') then
    raise exception 'has-payments';
  end if;
  return new;
end $$;

create trigger trg_guard_collection_update
  before update on collections
  for each row execute function guard_collection_update();

create function guard_collection_delete() returns trigger language plpgsql as $$
begin
  if exists (select 1 from transactions where collection_id = old.id) then
    raise exception 'has-transactions';
  end if;
  return old;
end $$;

create trigger trg_guard_collection_delete
  before delete on collections
  for each row execute function guard_collection_delete();

-- A student who already paid cannot be removed from a collection that still exists
-- (deleting the whole collection cascades here, but it is only allowed when nothing was paid).
create function guard_collection_student_delete() returns trigger language plpgsql as $$
begin
  if exists (select 1 from collections where id = old.collection_id)
     and exists (select 1 from transactions
                 where collection_id = old.collection_id and student_id = old.student_id and source = 'payment') then
    raise exception 'student-paid';
  end if;
  return old;
end $$;

create trigger trg_guard_collection_student_delete
  before delete on collection_students
  for each row execute function guard_collection_student_delete();
