-- ==================================================================
-- DeliFood - esquema inicial (PostgreSQL 14+)
-- Ejecutar con:  npm run db:migrate
-- ==================================================================

-- ------------------------------------------------------------------
-- Clientes y administradores
-- ------------------------------------------------------------------
create table if not exists users (
  id            bigserial primary key,
  full_name     text        not null,
  email         text        not null,
  password_hash text        not null,
  phone         text,
  address       text,
  role          text        not null default 'customer'
                            check (role in ('customer', 'admin')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists users_email_unique on users (lower(email));

-- ------------------------------------------------------------------
-- Catalogo de productos
-- ------------------------------------------------------------------
create table if not exists products (
  id          bigserial primary key,
  slug        text        not null unique,
  name        text        not null,
  description text        not null default '',
  category    text        not null default 'General',
  unit        text        not null default 'unidad',
  emoji       text        not null default '🍽️',
  price_cents integer     not null check (price_cents >= 0),
  stock       integer     not null default 0 check (stock >= 0),
  image_url   text,
  is_active   boolean     not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists products_category_idx on products (category);
create index if not exists products_active_idx on products (is_active);

-- ------------------------------------------------------------------
-- Pedidos
-- ------------------------------------------------------------------
create table if not exists orders (
  id                 bigserial primary key,
  order_number       text        not null unique,
  user_id            bigint      not null references users (id) on delete cascade,
  status             text        not null default 'pendiente'
                                 check (status in ('pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado', 'cancelado')),
  payment_method     text        not null default 'efectivo'
                                 check (payment_method in ('efectivo', 'transferencia', 'qr')),
  subtotal_cents     integer     not null check (subtotal_cents >= 0),
  delivery_fee_cents integer     not null default 0 check (delivery_fee_cents >= 0),
  total_cents        integer     not null check (total_cents >= 0),
  delivery_address   text        not null,
  delivery_date      date,
  delivery_slot      text,
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists orders_user_idx on orders (user_id, created_at desc);
create index if not exists orders_status_idx on orders (status);

create table if not exists order_items (
  id               bigserial primary key,
  order_id         bigint  not null references orders (id) on delete cascade,
  product_id       bigint  references products (id) on delete set null,
  product_name     text    not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity         integer not null check (quantity > 0),
  line_total_cents integer not null check (line_total_cents >= 0)
);

create index if not exists order_items_order_idx on order_items (order_id);

-- ------------------------------------------------------------------
-- Planes y suscripciones
-- ------------------------------------------------------------------
create table if not exists subscription_plans (
  id                    bigserial primary key,
  slug                  text    not null unique,
  name                  text    not null,
  tagline               text,
  description           text    not null default '',
  price_cents           integer not null check (price_cents >= 0),
  deliveries_per_month  integer not null default 4 check (deliveries_per_month > 0),
  contents              text[]  not null default '{}',
  is_featured           boolean not null default false,
  is_active             boolean not null default true,
  sort_order            integer not null default 0,
  created_at            timestamptz not null default now()
);

create table if not exists subscriptions (
  id               bigserial primary key,
  user_id          bigint      not null references users (id) on delete cascade,
  plan_id          bigint      not null references subscription_plans (id),
  frequency        text        not null default 'semanal'
                               check (frequency in ('semanal', 'quincenal', 'mensual')),
  status           text        not null default 'activa'
                               check (status in ('activa', 'pausada', 'cancelada')),
  delivery_address text        not null,
  notes            text,
  next_delivery    date        not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  canceled_at      timestamptz
);

create index if not exists subscriptions_user_idx on subscriptions (user_id, created_at desc);
create index if not exists subscriptions_status_idx on subscriptions (status);

-- ------------------------------------------------------------------
-- Trigger generico para updated_at
-- ------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists users_updated_at on users;
create trigger users_updated_at before update on users
for each row execute function set_updated_at();

drop trigger if exists products_updated_at on products;
create trigger products_updated_at before update on products
for each row execute function set_updated_at();

drop trigger if exists orders_updated_at on orders;
create trigger orders_updated_at before update on orders
for each row execute function set_updated_at();

drop trigger if exists subscriptions_updated_at on subscriptions;
create trigger subscriptions_updated_at before update on subscriptions
for each row execute function set_updated_at();
