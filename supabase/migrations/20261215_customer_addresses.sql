begin;
create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label varchar(60) not null check (trim(label) <> ''),
  address varchar(500) not null check (trim(address) <> ''),
  city varchar(120) not null check (trim(city) <> ''),
  district varchar(120) not null check (trim(district) <> ''),
  postal_code varchar(20) not null check (trim(postal_code) <> ''),
  delivery_zone text not null check (delivery_zone in ('inside','outside')),
  created_at timestamptz not null default now(),
  unique(user_id,label)
);
alter table public.customer_addresses enable row level security;
revoke all on public.customer_addresses from public, anon, authenticated;
grant select,insert,update,delete on public.customer_addresses to authenticated;
create policy own_addresses on public.customer_addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.my_vip_savings() returns numeric
language sql stable security invoker set search_path = ''
as $$
  select coalesce(sum(vip_discount), 0) from public.orders
  where user_id = auth.uid() and lower(status) = 'delivered';
$$;
revoke all on function public.my_vip_savings() from public;
grant execute on function public.my_vip_savings() to authenticated;
commit;
