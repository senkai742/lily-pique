begin;
create table public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.admin_users(user_id) on delete cascade,
  kind text not null check(kind in ('order','membership')),
  resource_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(user_id,kind,resource_id)
);
create index admin_inbox on public.admin_notifications(user_id,created_at desc);
create table public.admin_push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.admin_users(user_id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null
);
create index admin_devices on public.admin_push_devices(user_id);
alter table public.admin_notifications enable row level security;
alter table public.admin_push_devices enable row level security;
revoke all on public.admin_notifications,public.admin_push_devices from public,anon,authenticated;
grant select on public.admin_users to service_role;
grant all on public.admin_notifications,public.admin_push_devices to service_role;
grant select,update(read_at) on public.admin_notifications to authenticated;
create policy own_inbox on public.admin_notifications for select to authenticated
 using (public.is_admin() and user_id=auth.uid());
create policy own_read on public.admin_notifications for update to authenticated
 using (public.is_admin() and user_id=auth.uid()) with check (public.is_admin() and user_id=auth.uid());
commit;
