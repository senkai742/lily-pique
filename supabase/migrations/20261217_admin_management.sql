begin;

alter table public.admin_users add column is_owner boolean not null default false;
create unique index admin_single_owner on public.admin_users(is_owner) where is_owner;
revoke all on public.admin_users from public,anon,authenticated;

-- If there are multiple admins, set the owner separately using the README.
update public.admin_users set is_owner=true
where (select count(*) from public.admin_users)=1;

create table public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check(email=lower(trim(email))),
  invited_by uuid not null references public.admin_users(user_id) on delete cascade,
  expires_at timestamptz not null default (now()+interval '7 days')
);
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from public,anon,authenticated;
grant select on public.admin_invites to service_role;

create function public.is_store_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.admin_users where user_id=auth.uid() and is_owner);
$$;

-- Only the recipient can see and accept a still-valid offer.
create function public.my_admin_invite() returns uuid
language sql stable security definer set search_path='' as $$
  select i.id from public.admin_invites i
  join auth.users u on u.id=auth.uid() and lower(u.email)=i.email
  join public.admin_users a on a.user_id=i.invited_by and a.is_owner
  where u.email_confirmed_at is not null and i.expires_at>now()
    and not public.is_admin();
$$;

create function public.accept_admin_invite(invite_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  delete from public.admin_invites
    where id=invite_id and id=public.my_admin_invite() and expires_at>now();
  if not found then return false; end if;
  insert into public.admin_users(user_id) values(auth.uid()) on conflict do nothing;
  return true;
end;
$$;

-- Restrict every mutation independently of the dashboard UI.
create function public.manage_staff(operation text, target_email text, target_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
  address text := lower(trim(target_email));
  person uuid;
  invitation uuid;
begin
  perform 1 from public.admin_users where user_id=auth.uid() and is_owner for update;
  if not found then raise insufficient_privilege; end if;

  if operation='remove' then
    delete from public.admin_users
      where user_id=target_id and not is_owner and user_id<>auth.uid();
    if not found then return 'protected'; end if;
    return 'removed';
  elsif operation='cancel' then
    delete from public.admin_invites where id=target_id;
    if not found then return 'gone'; end if;
    return 'cancelled';
  end if;

  if address is null or length(address)>254 or address !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$'
    then return 'invalid'; end if;
  select id into person from auth.users
    where lower(email)=address and email_confirmed_at is not null;
  if exists(select 1 from public.admin_users where user_id=person)
    then return 'already'; end if;

  if operation='promote' then
    if person is null then return 'unverified'; end if;
    delete from public.admin_invites where email=address;
    insert into public.admin_users(user_id) values(person) on conflict do nothing;
    return 'promoted';
  elsif operation='invite' then
    insert into public.admin_invites(email, invited_by) values(address,auth.uid())
      on conflict(email) do update set id=excluded.id, invited_by=excluded.invited_by, expires_at=excluded.expires_at
      returning id into invitation;
    return invitation::text;
  end if;
  return 'invalid';
end;
$$;

revoke all on function public.is_store_owner(),public.my_admin_invite(),
  public.accept_admin_invite(uuid),public.manage_staff(text,text,uuid) from public,anon;
grant execute on function public.is_store_owner(),public.my_admin_invite(),
  public.accept_admin_invite(uuid),public.manage_staff(text,text,uuid) to authenticated;
commit;
