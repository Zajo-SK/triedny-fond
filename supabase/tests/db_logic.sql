-- Self-rolling-back DB logic test. Success = error message 'TEST-OK' (everything is rolled back).
do $$
declare
  te uuid; tr uuid; c uuid; c2 uuid; c3 uuid; c4 uuid; sid uuid; ids uuid[] := '{}'; n int;
  bal_te int; bal_tr int; pairs int; msg text;
begin
  select id into te from funds where name = 'Terénne dni';
  select id into tr from funds where name = 'Tr. fond';
  for n in 1..20 loop
    insert into students (name) values ('T' || n) returning id into sid;
    ids := ids || sid;
  end loop;
  insert into collections (name, cents_per_child, fund_id) values ('Výlet', 750, te) returning id into c;
  insert into collection_students select c, unnest(ids);
  insert into transactions (fund_id, kind, cents, date, description, student_id, collection_id, source)
    select te, 'income', 750, current_date, 'Výlet', unnest(ids), c, 'payment';
  insert into transactions (fund_id, kind, cents, date, collection_id, source)
    values (te, 'expense', 14000, current_date, c, 'manual');

  -- double payment must be rejected by the unique index
  begin
    insert into transactions (fund_id, kind, cents, date, student_id, collection_id, source)
      values (te, 'income', 750, current_date, ids[1], c, 'payment');
    raise exception 'FAIL: duplicate payment accepted';
  exception when unique_violation then null; end;

  -- invalid / same-fund transfers are rejected and write nothing
  begin perform close_collection(c, te, 1000, current_date); raise exception 'FAIL: same-fund accepted';
  exception when others then if sqlerrm <> 'same-fund' then raise exception 'FAIL same-fund got %', sqlerrm; end if; end;
  begin perform close_collection(c, tr, 1001, current_date); raise exception 'FAIL: too much accepted';
  exception when others then if sqlerrm <> 'invalid-amount' then raise exception 'FAIL invalid-amount got %', sqlerrm; end if; end;
  begin perform close_collection(c, tr, 0, current_date); raise exception 'FAIL: zero accepted';
  exception when others then if sqlerrm <> 'invalid-amount' then raise exception 'FAIL zero got %', sqlerrm; end if; end;
  if (select closed_at from collections where id = c) is not null then raise exception 'FAIL: closed after errors'; end if;

  -- real close with transfer of the surplus
  perform close_collection(c, tr, 1000, current_date);
  select coalesce(sum(case when kind = 'income' then cents else -cents end), 0) into bal_te from transactions where fund_id = te;
  select coalesce(sum(case when kind = 'income' then cents else -cents end), 0) into bal_tr from transactions where fund_id = tr;
  if bal_te <> 0 then raise exception 'FAIL: te balance %', bal_te; end if;
  if bal_tr <> 1000 then raise exception 'FAIL: tr balance %', bal_tr; end if;
  select count(distinct transfer_id) into pairs from transactions where source = 'transfer';
  if pairs <> 1 or (select count(*) from transactions where source = 'transfer') <> 2 then raise exception 'FAIL: transfer pair'; end if;

  -- closed collection: second close and un-paying are rejected
  begin perform close_collection(c, null, null, current_date); raise exception 'FAIL: closed twice';
  exception when others then if sqlerrm <> 'already-closed' then raise exception 'FAIL already-closed got %', sqlerrm; end if; end;
  begin delete from transactions where collection_id = c and student_id = ids[1] and source = 'payment'; raise exception 'FAIL: unpay in closed';
  exception when others then if sqlerrm <> 'collection-closed' then raise exception 'FAIL collection-closed got %', sqlerrm; end if; end;

  -- close without transfer works
  insert into collections (name, cents_per_child, fund_id) values ('Druhá', 500, te) returning id into c2;
  perform close_collection(c2, null, null, current_date);

  -- editing rules (migration 0002)
  begin update collections set name = 'X' where id = c; raise exception 'FAIL: closed edit accepted';
  exception when others then if sqlerrm <> 'collection-closed' then raise exception 'FAIL closed edit got %', sqlerrm; end if; end;
  insert into collections (name, cents_per_child, fund_id) values ('Tretia', 500, te) returning id into c3;
  insert into collection_students select c3, unnest(ids[1:3]);
  update collections set cents_per_child = 600 where id = c3;  -- no payments yet: allowed
  insert into transactions (fund_id, kind, cents, date, student_id, collection_id, source)
    values (te, 'income', 600, current_date, ids[1], c3, 'payment');
  update collections set name = 'Tretia 2' where id = c3;      -- rename always allowed
  begin update collections set cents_per_child = 700 where id = c3; raise exception 'FAIL: price change after payment';
  exception when others then if sqlerrm <> 'has-payments' then raise exception 'FAIL has-payments got %', sqlerrm; end if; end;
  begin update collections set fund_id = tr where id = c3; raise exception 'FAIL: fund change after payment';
  exception when others then if sqlerrm <> 'has-payments' then raise exception 'FAIL fund has-payments got %', sqlerrm; end if; end;
  begin delete from collection_students where collection_id = c3 and student_id = ids[1]; raise exception 'FAIL: paid student removed';
  exception when others then if sqlerrm <> 'student-paid' then raise exception 'FAIL student-paid got %', sqlerrm; end if; end;
  delete from collection_students where collection_id = c3 and student_id = ids[2];  -- unpaid: allowed
  begin delete from collections where id = c3; raise exception 'FAIL: delete with payment';
  exception when others then if sqlerrm <> 'has-transactions' then raise exception 'FAIL has-transactions got %', sqlerrm; end if; end;
  insert into collections (name, cents_per_child, fund_id) values ('Prázdna', 500, te) returning id into c4;
  insert into collection_students select c4, unnest(ids[1:2]);
  delete from collections where id = c4;                      -- empty: allowed, links cascade
  if exists (select 1 from collections where id = c4) then raise exception 'FAIL: empty not deleted'; end if;

  raise exception 'TEST-OK';
end $$;
