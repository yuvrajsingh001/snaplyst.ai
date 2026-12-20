-- Monthly consumption survives product deletion. Only the verified billing
-- webhook writes subscriptions. Billing periods and product counts use UTC.
create table public.snaplyst_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  subscription_id text unique,
  paid_until timestamptz,
  synced_at timestamptz not null default now()
);
create table public.snaplyst_usage (
  user_id uuid references auth.users(id) on delete cascade,
  month_start date not null,
  products integer not null check (products >= 0),
  primary key (user_id,month_start)
);
alter table public.snaplyst_subscriptions enable row level security;
alter table public.snaplyst_usage enable row level security;
revoke all on public.snaplyst_usage, public.snaplyst_subscriptions from public,anon,authenticated;
grant select,insert,update,delete on public.snaplyst_subscriptions to service_role;

create function public.snaplyst_plan() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('pro',exists(select 1 from public.snaplyst_subscriptions
    where user_id=auth.uid() and paid_until>now()),'used',coalesce((select products from public.snaplyst_usage
    where user_id=auth.uid() and month_start=date_trunc('month',now() at time zone 'UTC')::date),0));
$$;
revoke all on function public.snaplyst_plan() from public,anon;
grant execute on function public.snaplyst_plan() to authenticated;

create function public.snaplyst_count_product() returns trigger language plpgsql security definer set search_path='' as $$
declare
  current_month date := date_trunc('month',now() at time zone 'UTC')::date;
  used integer;
begin
  insert into public.snaplyst_usage(user_id, month_start, products) values(new.owner_id,current_month,1)
  on conflict(user_id,month_start) do update set products=public.snaplyst_usage.products+1
  returning products into used;
  if used>100 and not exists(select 1 from public.snaplyst_subscriptions where user_id=new.owner_id and paid_until>now()) then
    raise exception 'Free plan limit reached (100 products this month). Upgrade to Pro or wait until next month.';
  end if;
  return new;
end $$;
revoke all on function public.snaplyst_count_product() from public,anon,authenticated;
lock table public.product_stacks in share row exclusive mode;
insert into public.snaplyst_usage(user_id, month_start, products)
select p.owner_id,date_trunc('month',now() at time zone 'UTC')::date,count(*) from public.product_stacks p
join auth.users u on u.id=p.owner_id
where p.created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC'
group by p.owner_id;
create trigger snaplyst_count_product after insert on public.product_stacks
for each row execute function public.snaplyst_count_product();

-- A rejected photo insert rolls back the product and usage counter together.
create function public.snaplyst_create_listing(
  listing_title text, listing_description text, listing_price numeric,
  listing_metadata jsonb, photos jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  actor uuid := auth.uid();
  listing public.product_stacks;
  saved jsonb;
begin
  if actor is null or nullif(trim(listing_title),'') is null or coalesce(jsonb_array_length(photos),0)=0 then
    raise exception 'A title and at least one photo are required';
  end if;
  if exists(select 1 from jsonb_array_elements(photos) p where split_part(coalesce(p->>'path',''),'/',1)<>actor::text) then
    raise exception 'Invalid photo path';
  end if;
  insert into public.product_stacks(owner_id,title,description,price,currency,metadata)
  values(actor,trim(listing_title),listing_description,listing_price,'AUD',listing_metadata)
  returning * into listing;
  with inserted as (
    insert into public.product_images(owner_id,stack_id,storage_path,filename,processed,created_at)
    select actor,listing.id,p->>'path',p->>'filename',false,now()+n*interval '1 microsecond'
    from jsonb_array_elements(photos) with ordinality as data(p,n)
    returning *
  ) select jsonb_agg(to_jsonb(i) order by i.created_at) into saved from inserted i;
  return jsonb_build_object('product',to_jsonb(listing),'images',saved);
end $$;
revoke all on function public.snaplyst_create_listing(text,text,numeric,jsonb,jsonb) from public,anon;
grant execute on function public.snaplyst_create_listing(text,text,numeric,jsonb,jsonb) to authenticated;
