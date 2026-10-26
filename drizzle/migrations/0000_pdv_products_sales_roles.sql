create extension if not exists pgcrypto with schema extensions;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null,
  category text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  total numeric(10,2) not null,
  payment_method text not null,
  user_id uuid,
  created_at timestamptz not null default now()
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  unit_price numeric(10,2) not null,
  quantity integer not null
);

create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  )
$$;

-- Grants
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;

grant select, insert on public.sales to authenticated;
grant all on public.sales to service_role;

grant select, insert on public.sale_items to authenticated;
grant all on public.sale_items to service_role;

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

-- RLS
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.user_roles enable row level security;

create policy "Public can view active products"
  on public.products for select to anon
  using (active = true);

create policy "Admin can view all products"
  on public.products for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admin can insert products"
  on public.products for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admin can update products"
  on public.products for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admin can delete products"
  on public.products for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admin can view sales"
  on public.sales for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admin can create sales"
  on public.sales for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Admin can view sale items"
  on public.sale_items for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admin can create sale items"
  on public.sale_items for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

create policy "Users can view own roles"
  on public.user_roles for select to authenticated
  using (auth.uid() = user_id);

-- Seed catalog with the products already shown on the site
insert into public.products (name, description, price, category, sort_order) values
  ('Brahma Duplo Malte', 'Lata 350ml', 4.49, 'Cervejas', 1),
  ('Heineken', 'Long neck 330ml', 7.99, 'Cervejas', 2),
  ('Skol', 'Pack 12 latas 350ml', 39.90, 'Cervejas', 3),
  ('Spaten', 'Lata 350ml', 4.99, 'Cervejas', 4),
  ('Smirnoff', 'Vodka 998ml', 44.90, 'Destilados', 5),
  ('Johnnie Walker Red', 'Whisky 1L', 109.90, 'Destilados', 6),
  ('Gin Tanqueray', '750ml', 129.90, 'Destilados', 7),
  ('Vinho Tinto Suave', 'Garrafa 750ml', 29.90, 'Vinhos', 8),
  ('Red Bull', 'Lata 250ml', 9.99, 'Energéticos', 9),
  ('Monster', 'Lata 473ml', 10.99, 'Energéticos', 10),
  ('Coca-Cola', 'Garrafa 2L', 11.99, 'Sem álcool', 11),
  ('Água com gás', '500ml', 3.50, 'Sem álcool', 12),
  ('Gelo em cubo', 'Saco 5kg', 14.90, 'Gelo', 13),
  ('Gelo de coco', 'Pacote 10un', 12.00, 'Gelo', 14);

-- Admin (caixa) account
with u as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    'admin@willianadega.com',
    extensions.crypt('Adega@2026', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(), now(), '', '', ''
  )
  returning id
),
i as (
  insert into auth.identities (user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select id, 'email', jsonb_build_object('sub', id::text, 'email', 'admin@willianadega.com'), 'email', now(), now(), now()
  from u
)
insert into public.user_roles (user_id, role)
select id, 'admin' from u;