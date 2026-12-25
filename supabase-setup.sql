
-- PIPEWORKS initial Supabase schema
-- Run in Supabase SQL Editor. Then create an Auth user and add its UUID to admin_users.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  brand text,
  model text,
  price numeric(10,2) not null default 0 check (price >= 0),
  engine_type text,
  condition text,
  description text,
  image_url text,
  dba_url text,
  location text not null default 'Kokkedal',
  status text not null default 'available' check (status in ('draft','available','reserved','sold')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists location text not null default 'Kokkedal';
alter table public.products add column if not exists image_urls jsonb not null default '[]'::jsonb;

create table if not exists public.product_fitments (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  fitment_label text not null
);

create table if not exists public.customer_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  exhaust_brand text,
  exhaust_model text,
  status text not null default 'new' check (status in ('new','contacted','searching','found','completed','closed')),
  admin_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.seller_offers (
  id uuid primary key default gen_random_uuid(),
  seller_name text not null,
  contact text not null,
  exhaust_brand text not null,
  exhaust_model text,
  requested_work text,
  contact_consent boolean not null default false,
  photo_paths text[] not null default '{}',
  -- Legacy fields remain nullable so older submissions are preserved during upgrades.
  phone text,
  email text,
  asking_price_dkk numeric(10,2) check (asking_price_dkk >= 0),
  scooter_brand text,
  scooter_model text,
  engine_type text,
  condition text,
  description text,
  comments text,
  status text not null default 'new' check (status in ('new','contacted','accepted','rejected','completed')),
  admin_notes text,
  created_at timestamptz not null default now()
);

-- Upgrade existing PIPEWORKS databases to the streamlined sell form.
alter table public.seller_offers add column if not exists contact text;
alter table public.seller_offers add column if not exists requested_work text;
alter table public.seller_offers add column if not exists contact_consent boolean not null default false;
alter table public.seller_offers alter column phone drop not null;
alter table public.seller_offers alter column asking_price_dkk drop not null;
alter table public.seller_offers alter column condition drop not null;
alter table public.seller_offers alter column description drop not null;

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  work_type text,
  image_url text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.product_fitments enable row level security;
alter table public.customer_requests enable row level security;
alter table public.seller_offers enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.contact_messages enable row level security;

-- Explicit Data API grants. RLS policies below still decide which rows are allowed.
grant select on public.products, public.product_fitments, public.portfolio_projects to anon, authenticated;
grant insert on public.customer_requests, public.seller_offers, public.contact_messages to anon, authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, update, delete on public.products, public.product_fitments,
  public.customer_requests, public.seller_offers, public.portfolio_projects,
  public.contact_messages to authenticated;

-- Admin membership is only visible to the signed-in user whose UUID is stored.
create policy "Admins can read own membership" on public.admin_users
for select to authenticated using (user_id = (select auth.uid()));

-- Public visitors can see only published marketplace statuses (not drafts).
create policy "Public can read non-draft products" on public.products
for select to anon, authenticated using (status in ('available','reserved','sold'));
create policy "Public can read fitments for visible products" on public.product_fitments
for select to anon, authenticated using (
  exists (select 1 from public.products p where p.id = product_id and p.status in ('available','reserved','sold'))
);

-- Admin access is verified against the admin_users table.
create policy "Admins manage products" on public.products
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

create policy "Admins manage fitments" on public.product_fitments
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

-- Public can submit requests/offers/messages, but cannot read them.
create policy "Anyone can submit customer requests" on public.customer_requests
for insert to anon, authenticated with check (true);
create policy "Admins manage customer requests" on public.customer_requests
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

create policy "Anyone can submit seller offers" on public.seller_offers
for insert to anon, authenticated with check (true);
create policy "Admins manage seller offers" on public.seller_offers
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

create policy "Public can read published portfolio" on public.portfolio_projects
for select to anon, authenticated using (published = true);
create policy "Admins manage portfolio" on public.portfolio_projects
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

create policy "Anyone can submit contact messages" on public.contact_messages
for insert to anon, authenticated with check (true);
create policy "Admins read contact messages" on public.contact_messages
for select to authenticated using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

-- Storage buckets: product images are public; seller-offer photos are private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
 ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']),
 ('intake-photos','intake-photos',false,5242880,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy "Public read product images" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects
for insert to authenticated with check (
 bucket_id = 'product-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);
create policy "Admins update product images" on storage.objects
for update to authenticated using (
 bucket_id = 'product-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
) with check (
 bucket_id = 'product-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);
create policy "Admins delete product images" on storage.objects
for delete to authenticated using (
 bucket_id = 'product-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);

-- Anyone may upload offer photos to the private intake bucket, but only admins can view them.
create policy "Public can upload offer photos" on storage.objects
for insert to anon, authenticated with check (bucket_id = 'intake-photos');
create policy "Admins can view offer photos" on storage.objects
for select to authenticated using (
 bucket_id = 'intake-photos' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);
create policy "Admins can delete offer photos" on storage.objects
for delete to authenticated using (
 bucket_id = 'intake-photos' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
);

-- After creating your admin Auth user, replace the email below and run:
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'YOUR_ADMIN_EMAIL';

 
-- Frisk op service requests: separate from offers to buy/sell exhausts.
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  exhaust_brand text not null,
  exhaust_model text not null,
  photo_path text not null,
  description text not null,
  status text not null default 'new'
    check (status in ('new','accepted','declined','contacted','completed')),
  admin_notes text,
  created_at timestamptz not null default now()
);
alter table public.service_requests enable row level security;
grant insert on public.service_requests to anon, authenticated;
grant select, update, delete on public.service_requests to authenticated;
drop policy if exists "Anyone can submit service requests" on public.service_requests;
create policy "Anyone can submit service requests" on public.service_requests
for insert to anon, authenticated with check (true);
drop policy if exists "Admins manage service requests" on public.service_requests;
create policy "Admins manage service requests" on public.service_requests
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));


-- Private PIPEWORKS bookkeeping ledger. Accessible only to signed-in admins.
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  entry_type text not null check (entry_type in ('income','expense')),
  category text not null check (category in ('exhausts','purchases','shipping','materials','packaging','tools','cleaning','sales','services','advertising','website','fees','refund','loan','other','loan_repayment')),
  amount_dkk numeric(12,2) not null check (amount_dkk > 0),
  item_amount_dkk numeric(12,2) not null default 0 check (item_amount_dkk >= 0),
  shipping_amount_dkk numeric(12,2) not null default 0 check (shipping_amount_dkk >= 0),
  constraint finance_category_matches_entry_type check ((entry_type = 'income' and category in ('sales','services','refund','loan','other')) or (entry_type = 'expense' and category in ('exhausts','purchases','shipping','materials','packaging','tools','cleaning','advertising','website','fees','other'))),
  description text not null,
  transaction_date date not null default current_date,
  counterparty text,
  item_reference text,
  order_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Upgrade existing rows and keep the item/shipping split available.
alter table public.finance_transactions add column if not exists item_amount_dkk numeric(12,2) not null default 0;
alter table public.finance_transactions add column if not exists shipping_amount_dkk numeric(12,2) not null default 0;
alter table public.finance_transactions add column if not exists order_number text;
update public.finance_transactions set item_amount_dkk = amount_dkk where item_amount_dkk = 0 and shipping_amount_dkk = 0;
alter table public.finance_transactions drop constraint if exists finance_transactions_category_check;
alter table public.finance_transactions add constraint finance_transactions_category_check check (category in ('exhausts','purchases','shipping','materials','packaging','tools','cleaning','sales','services','advertising','website','fees','refund','loan','other','loan_repayment'));
alter table public.finance_transactions drop constraint if exists finance_category_matches_entry_type;
alter table public.finance_transactions add constraint finance_category_matches_entry_type check ((entry_type = 'income' and category in ('sales','services','refund','loan','other')) or (entry_type = 'expense' and category in ('exhausts','purchases','shipping','materials','packaging','tools','cleaning','advertising','website','fees','other')));
alter table public.finance_transactions enable row level security;
grant select, insert, update, delete on public.finance_transactions to authenticated;
drop policy if exists "Admins manage finance transactions" on public.finance_transactions;
create policy "Admins manage finance transactions" on public.finance_transactions
for all to authenticated
using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));


-- Finance loan tracking and repayment workflow (added December 2026).
alter table public.finance_transactions
 add column if not exists is_loan boolean not null default false,
 add column if not exists loan_repaid_at date,
 add column if not exists loan_repayment_id uuid references public.finance_transactions(id) on delete set null,
 add column if not exists loan_parent_id uuid references public.finance_transactions(id) on delete set null;
alter table public.finance_transactions drop constraint if exists finance_category_matches_entry_type;
alter table public.finance_transactions add constraint finance_category_matches_entry_type
 check ((entry_type = 'income' and category in ('sales','services','refund','loan','other')) or
 (entry_type = 'expense' and category in ('exhausts','purchases','shipping','materials','packaging','tools','cleaning','advertising','website','fees','other','loan_repayment')));
create or replace function public.repay_finance_loan(p_loan_id uuid, p_paid_date date)
returns uuid language plpgsql security invoker set search_path = public as $$
declare loan_row public.finance_transactions%rowtype;
declare new_expense_id uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.admin_users where user_id=auth.uid()) then raise exception 'Not authorized'; end if;
 update public.finance_transactions set loan_repaid_at=p_paid_date where id=p_loan_id and entry_type='income' and is_loan=true and loan_repaid_at is null returning * into loan_row;
 if not found then raise exception 'Loan not found or already repaid'; end if;
 insert into public.finance_transactions(entry_type,category,amount_dkk,item_amount_dkk,shipping_amount_dkk,transaction_date,description,counterparty,item_reference,loan_parent_id)
 values('expense','loan_repayment',loan_row.amount_dkk,loan_row.item_amount_dkk,loan_row.shipping_amount_dkk,p_paid_date,loan_row.description,loan_row.counterparty,loan_row.item_reference,p_loan_id) returning id into new_expense_id;
 update public.finance_transactions set loan_repayment_id=new_expense_id where id=p_loan_id;
 return new_expense_id;
end; $$;
grant execute on function public.repay_finance_loan(uuid,date) to authenticated;
