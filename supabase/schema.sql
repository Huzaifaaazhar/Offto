-- Offto backend schema (Supabase / Postgres + PostGIS).
-- Mirrors the local-first store in src/store/index.ts so the app can sync later.
create extension if not exists postgis;

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table places (
  id text primary key,                         -- stable id, e.g. "attabad-lake" or "g-<googlePlaceId>"
  google_place_id text unique,
  name text not null,
  city text, country text,
  iso text,                                    -- 'PK', or 'GB-SCT' for UK nations; drives the flag
  region text, district text, state text,
  kinds text[] not null default '{}',          -- castle, lake, waterfall, old town ... (search + filters)
  aliases text[] not null default '{}',
  note text,
  approx boolean not null default false,       -- pin is a best guess
  source text not null default 'catalog',      -- catalog | google | osm | user
  wikipedia text, osm text,
  photo_credit text, source_url text,
  category text not null default 'landmark'
    check (category in ('landmark','nature','food','beach','culture','stay','adventure')),
  location geography(point, 4326) not null,
  blurb text, hours text, address text,
  photo_url text, photos text[] default '{}',
  typical_minutes int not null default 120,
  price_level smallint check (price_level between 0 and 4),
  best_months smallint[] not null default '{}',
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index places_location_idx on places using gist (location);
create index places_kinds_idx on places using gin (kinds);
create index places_iso_idx on places (iso);

-- The "IMDb layer": wishlist / visited / favorite per user and place.
create table place_marks (
  user_id uuid references profiles on delete cascade,
  place_id text references places on delete cascade,
  wishlist boolean not null default false,
  visited boolean not null default false,
  favorite boolean not null default false,
  visited_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create table reel_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  place_id text references places on delete set null,
  url text not null,
  platform text not null check (platform in ('instagram','tiktok','youtube','other')),
  caption text,
  created_at timestamptz not null default now()
);

create table trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  title text not null, destination text,
  currency text not null default 'USD',
  budget numeric not null default 0,
  -- Rates the traveller typed in: units of `currency` per 1 unit of the key, e.g. {"EUR": 1.08}.
  rates jsonb not null default '{}'::jsonb,
  notes text,
  suggestions text,                                  -- what to change next time
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  position int not null default 0,
  day_date date,                                     -- null while the trip has no dates yet
  unique (trip_id, position)
);

create table trip_stops (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references trip_days on delete cascade,
  place_id text references places on delete set null,
  title text not null,
  position int not null default 0,                   -- order within the day; untimed items keep their place
  kind text not null default 'place' check (kind in ('place','flight','stay','move')),
  start_min int check (start_min between 0 and 1439),            -- minutes after midnight, null when not set
  duration_min int not null default 60,
  cost numeric not null default 0,
  currency text,                                     -- null = the trip's currency
  category text not null default 'sight' check (category in ('sight','food','stay','transport','other')),
  notes text,
  suggestion text,                                   -- what to change next time
  photos jsonb,                                      -- the traveller's own photos: storage paths once a backend is connected
  flight jsonb,                                      -- {from,to,airline,number,departs,arrives,nextDay,connection,ref,ticket,leg}; legs on one ticket share `ticket`, the price sits on one leg
  stay jsonb,                                        -- {checkIn,checkOut,ref}
  move jsonb,                                        -- {mode: walk|cab|metro|bus|train|ferry|own|other, from, to}
  pin jsonb,                                         -- {lat,lng,label} for places that are not in the catalog
  visited boolean not null default false,
  visited_at timestamptz,
  actual_start_min int,
  actual_min int,
  rating smallint check (rating between 1 and 5),
  review text
);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips on delete cascade,
  title text not null, amount numeric not null,
  currency text,                                     -- null = the trip's currency
  category text not null default 'other' check (category in ('sight','food','stay','transport','other'))
);

create table posts (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  type text not null check (type in ('tip','timing','best_time','review')),
  body text not null,
  months smallint[],                -- for best_time
  rating smallint check (rating between 1 and 5),  -- for review
  created_at timestamptz not null default now()
);
create index posts_place_idx on posts (place_id, created_at desc);

create table post_likes (
  post_id uuid references posts on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (post_id, user_id)
);

-- Row level security: private data is per user, community data is public-read.
alter table profiles enable row level security;
alter table place_marks enable row level security;
alter table reel_saves enable row level security;
alter table trips enable row level security;
alter table trip_days enable row level security;
alter table trip_stops enable row level security;
alter table expenses enable row level security;
alter table posts enable row level security;
alter table post_likes enable row level security;
alter table places enable row level security;

create policy "places readable" on places for select using (true);
create policy "posts readable" on posts for select using (true);
create policy "own posts" on posts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "likes readable" on post_likes for select using (true);
create policy "own likes" on post_likes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own marks" on place_marks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own reels" on reel_saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own trips" on trips for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own trip days" on trip_days for all
  using (exists (select 1 from trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from trips t where t.id = trip_id and t.user_id = auth.uid()));
create policy "own stops" on trip_stops for all
  using (exists (select 1 from trip_days d join trips t on t.id = d.trip_id where d.id = day_id and t.user_id = auth.uid()))
  with check (exists (select 1 from trip_days d join trips t on t.id = d.trip_id where d.id = day_id and t.user_id = auth.uid()));
create policy "own expenses" on expenses for all
  using (exists (select 1 from trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (exists (select 1 from trips t where t.id = trip_id and t.user_id = auth.uid()));

-- Places near a point, e.g. for "saved places near me":
create or replace function places_near(lat double precision, lng double precision, radius_m int default 50000)
returns setof places language sql stable as $$
  select * from places
  where st_dwithin(location, st_makepoint(lng, lat)::geography, radius_m)
  order by location <-> st_makepoint(lng, lat)::geography;
$$;
