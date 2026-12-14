begin;
-- Compatible with installations that skipped the previous admin migration.
alter table public.admin_users add column if not exists is_owner boolean not null default false;
create unique index if not exists admin_single_owner on public.admin_users(is_owner) where is_owner;
update public.admin_users set is_owner=true where (select count(*) from public.admin_users)=1;
revoke all on public.admin_users from public,anon,authenticated;
grant select,insert,delete on public.admin_users to service_role;

drop function if exists public.accept_admin_invite(uuid);
drop function if exists public.my_admin_invite();
drop function if exists public.manage_staff(text,text,uuid);

create or replace function public.is_store_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.admin_users where user_id=auth.uid() and is_owner);
$$;
revoke all on function public.is_store_owner() from public,anon;
grant execute on function public.is_store_owner() to authenticated;
commit;
