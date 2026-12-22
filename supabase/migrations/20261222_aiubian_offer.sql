begin;
alter table public.orders
  add column if not exists aiub_state text check (aiub_state in ('pending','photo','approved','rejected','regular','cancelled')),
  add column if not exists aiub_discount numeric(10,2) not null default 0,
  add column if not exists aiub_pickup boolean not null default false,
  add column if not exists aiub_ref uuid,
  add column if not exists aiub_changed_at timestamptz;

create unique index if not exists orders_aiub_ref on public.orders(aiub_ref) where aiub_ref is not null;

-- Keep held orders out of fulfillment even through direct dashboard status updates.
create or replace function public.guard_aiub_order() returns trigger language plpgsql as $$
begin
  if current_user in ('anon','authenticated') and
     (new.aiub_state,new.aiub_discount,new.aiub_pickup,new.aiub_ref,new.aiub_changed_at)
       is distinct from (old.aiub_state,old.aiub_discount,old.aiub_pickup,old.aiub_ref,old.aiub_changed_at)
    then raise exception 'Use the AIUBian review workflow'; end if;
  if new.aiub_state in ('pending','photo','rejected') and lower(new.status) <> 'pending'
    then raise exception 'Resolve AIUBian verification first'; end if;
  if new.aiub_state='cancelled' and lower(new.status)<>'cancelled'
    then raise exception 'Cancelled AIUBian order'; end if;
  return new;
end $$;
drop trigger if exists guard_aiub_order on public.orders;
create trigger guard_aiub_order before update on public.orders for each row execute function public.guard_aiub_order();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('aiub-verification','aiub-verification',false,4194304,array['application/json'])
on conflict (id) do update set public=false;
-- Existing product image policies must never grant access to verification files.
drop policy if exists aiub_private on storage.objects;
create policy aiub_private on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'aiub-verification') with check (bucket_id <> 'aiub-verification');
commit;
