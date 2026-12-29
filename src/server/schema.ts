/** Ordered migrations. Never edit a shipped entry: append a new one. Money is stored in halalas (1 SAR = 100). */
export const migrations: { id: string; sql: string }[] = [
  {
    id: "001_init",
    sql: /* sql */ `
create table cities (
  id text primary key, name_ar text not null, name_en text not null,
  lat double precision not null, lng double precision not null
);
create table neighborhoods (
  id text primary key, city_id text not null references cities(id),
  name_ar text not null, name_en text not null, lat double precision not null, lng double precision not null
);
create index on neighborhoods(city_id);

create table roles (
  id text primary key, scope text not null check (scope in ('hotel','platform')),
  name_ar text not null, name_en text not null, sort int not null default 0
);
create table permissions (
  id text primary key, scope text not null check (scope in ('hotel','platform')),
  name_ar text not null, name_en text not null, sort int not null default 0
);
create table role_permissions (
  role_id text not null references roles(id) on delete cascade,
  permission_id text not null references permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null check (email = lower(email)), phone text,
  password_hash text not null, platform_role text references roles(id),
  is_active boolean not null default true, must_change_password boolean not null default false,
  created_at timestamptz not null default now(), last_login_at timestamptz
);
create unique index users_email_key on users(email);

create table hotels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null, name_en text not null,
  cr_number text not null unique check (cr_number ~ '^[0-9]{10}$'),
  tourism_license text not null,
  category text not null check (category in ('hotel','resort','serviced_apartments')),
  stars int not null check (stars between 1 and 5),
  city_id text not null references cities(id), neighborhood_id text not null references neighborhoods(id),
  address text not null,
  lat double precision not null check (lat between 15 and 33), lng double precision not null check (lng between 34 and 56),
  phone text not null, email text not null, website text,
  rep_name text not null, rep_title text not null, rep_phone text not null,
  about_ar text not null default '', about_en text not null default '',
  amenities text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','verified','rejected','suspended')),
  status_reason text, verified_at timestamptz, verified_by uuid references users(id),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on hotels(status, city_id);

create table hotel_preferences (
  hotel_id uuid primary key references hotels(id) on delete cascade,
  accepting_referrals boolean not null default true,
  max_radius_km int not null default 25 check (max_radius_km between 1 and 500),
  min_partner_stars int not null default 1 check (min_partner_stars between 1 and 5),
  preferred_relationship text not null default 'any' check (preferred_relationship in ('any','preferred_first','preferred_only')),
  default_offer_hours int not null default 12 check (default_offer_hours between 1 and 72),
  email_notifications boolean not null default true
);

create table hotel_users (
  hotel_id uuid not null references hotels(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role_id text not null references roles(id),
  is_active boolean not null default true, created_at timestamptz not null default now(),
  primary key (hotel_id, user_id)
);
create index on hotel_users(user_id);

create table sessions (
  token_hash text primary key, user_id uuid not null references users(id) on delete cascade,
  hotel_id uuid references hotels(id) on delete cascade,
  ip text, user_agent text, created_at timestamptz not null default now(), expires_at timestamptz not null
);
create index on sessions(user_id);
create table rate_limits (key text primary key, count int not null, reset_at timestamptz not null);

create table hotel_photos (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id) on delete cascade,
  kind text not null check (kind in ('photo','logo')), mime text, data bytea, static_path text,
  sort int not null default 0, created_at timestamptz not null default now(),
  check ((data is not null and mime is not null) or static_path is not null)
);
create index on hotel_photos(hotel_id, kind, sort);
create unique index one_logo_per_hotel on hotel_photos(hotel_id) where kind = 'logo';

create table room_types (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id) on delete cascade,
  name_ar text not null, name_en text not null,
  kind text not null check (kind in ('standard','twin','family','suite','apartment')),
  capacity int not null check (capacity between 1 and 12), total_rooms int not null check (total_rooms between 1 and 2000),
  base_price bigint not null check (base_price > 0), is_active boolean not null default true,
  unique (id, hotel_id)
);
create index on room_types(hotel_id);

create table hotel_partnerships (
  id uuid primary key default gen_random_uuid(),
  hotel_a uuid not null references hotels(id), hotel_b uuid not null references hotels(id),
  requested_by uuid not null references hotels(id),
  status text not null check (status in ('pending','active','rejected','ended')),
  message text, created_at timestamptz not null default now(), responded_at timestamptz,
  check (hotel_a < hotel_b), check (requested_by in (hotel_a, hotel_b)), unique (hotel_a, hotel_b)
);
create index on hotel_partnerships(hotel_b);
create table partnership_events (
  id bigserial primary key, partnership_id uuid not null references hotel_partnerships(id) on delete cascade,
  hotel_id uuid references hotels(id), user_id uuid references users(id), event text not null,
  created_at timestamptz not null default now()
);
create index on partnership_events(partnership_id);
create table partner_preferences (
  hotel_id uuid not null references hotels(id) on delete cascade, partner_id uuid not null references hotels(id) on delete cascade,
  is_preferred boolean not null default false, is_blocked boolean not null default false,
  primary key (hotel_id, partner_id), check (hotel_id <> partner_id), check (not (is_preferred and is_blocked))
);

create table guests (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references hotels(id),
  name text not null, phone text not null, email text, created_at timestamptz not null default now()
);
create index on guests(hotel_id);

create table referral_requests (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  hotel_id uuid not null references hotels(id), created_by uuid references users(id), guest_id uuid not null references guests(id),
  rooms int not null check (rooms between 1 and 50), guests_count int not null check (guests_count between 1 and 200),
  check_in date not null, check_out date not null, nights int generated always as (check_out - check_in) stored,
  room_kind text not null check (room_kind in ('any','standard','twin','family','suite','apartment')),
  budget bigint not null check (budget > 0), budget_basis text not null check (budget_basis in ('total','per_room')),
  city_id text not null references cities(id), neighborhood_id text references neighborhoods(id),
  radius_km int not null check (radius_km between 1 and 500), min_stars int not null check (min_stars between 1 and 5),
  needs text[] not null default '{}', notes text not null default '',
  match_mode text not null default 'auto' check (match_mode in ('auto','manual')),
  status text not null check (status in ('draft','submitted','searching','offers_received','sent_to_guest','booked','expired','cancelled')),
  guest_consent_at timestamptz, offers_deadline timestamptz, submitted_at timestamptz, sent_to_guest_at timestamptz,
  closed_at timestamptz, cancel_reason text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (check_out > check_in), check (check_out - check_in <= 60),
  check (status = 'draft' or guest_consent_at is not null)
);
create index on referral_requests(hotel_id, created_at desc);
create index on referral_requests(status);

create table referral_recipients (
  id uuid primary key default gen_random_uuid(), referral_id uuid not null references referral_requests(id) on delete cascade,
  hotel_id uuid not null references hotels(id), source text not null check (source in ('auto','manual')),
  score int not null, score_detail jsonb not null default '{}', distance_km numeric(7,2) not null,
  status text not null default 'sent' check (status in ('sent','viewed','offered','declined','closed')),
  sent_at timestamptz not null default now(), viewed_at timestamptz, responded_at timestamptz, decline_reason text,
  unique (referral_id, hotel_id)
);
create index on referral_recipients(hotel_id, sent_at desc);

create table availability_confirmations (
  id uuid primary key default gen_random_uuid(), referral_id uuid not null references referral_requests(id) on delete cascade,
  hotel_id uuid not null references hotels(id), room_type_id uuid not null,
  rooms int not null check (rooms > 0), check_in date not null, check_out date not null,
  mode text not null check (mode in ('held','on_request')),
  confirmed_by uuid references users(id), confirmed_at timestamptz, valid_until timestamptz not null, released_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (room_type_id, hotel_id) references room_types(id, hotel_id),
  check (mode = 'on_request' or confirmed_at is not null)
);
create index on availability_confirmations(room_type_id) where released_at is null;

create table commission_agreements (
  id uuid primary key default gen_random_uuid(), label text not null,
  referring_hotel_id uuid references hotels(id), receiving_hotel_id uuid references hotels(id),
  commission_kind text not null check (commission_kind in ('percentage','fixed_booking','fixed_room_night')),
  commission_value bigint not null check (commission_value >= 0),
  fee_kind text not null check (fee_kind in ('percentage','fixed_booking','fixed_room_night')),
  fee_value bigint not null check (fee_value >= 0),
  base text not null default 'gross' check (base in ('gross','net_of_vat')),
  eligible_on text not null default 'completion' check (eligible_on in ('payment','completion')),
  eligibility_days int not null default 0 check (eligibility_days between 0 and 90),
  valid_from date not null, valid_to date, is_active boolean not null default true,
  created_by uuid references users(id), created_at timestamptz not null default now(), ended_at timestamptz,
  check (referring_hotel_id is null or receiving_hotel_id is not null),
  check (referring_hotel_id is distinct from receiving_hotel_id or referring_hotel_id is null),
  check (valid_to is null or valid_to >= valid_from),
  check (commission_kind <> 'percentage' or commission_value <= 10000),
  check (fee_kind <> 'percentage' or fee_value <= 10000)
);
comment on column commission_agreements.commission_value is 'basis points when percentage, halalas when fixed';

create table hotel_offers (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  referral_id uuid not null references referral_requests(id) on delete cascade, hotel_id uuid not null references hotels(id),
  recipient_id uuid not null references referral_recipients(id), room_type_id uuid not null,
  availability_id uuid not null references availability_confirmations(id),
  rooms int not null check (rooms > 0), nights int not null check (nights > 0),
  price_per_night bigint not null check (price_per_night > 0), total bigint not null,
  includes text[] not null default '{}', breakfast text not null check (breakfast in ('none','included','extra')),
  cancel_policy text not null check (cancel_policy in ('free_until','non_refundable')),
  free_cancel_hours int not null default 24 check (free_cancel_hours between 0 and 336),
  late_cancel_penalty text not null default 'first_night' check (late_cancel_penalty in ('first_night','full')),
  notes text not null default '', expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active','withdrawn','expired','accepted','rejected')),
  revision int not null default 1, shared boolean not null default false,
  agreement_id uuid not null references commission_agreements(id), terms jsonb not null,
  commission_amount bigint not null, platform_fee bigint not null,
  created_by uuid references users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (room_type_id, hotel_id) references room_types(id, hotel_id),
  check (total = price_per_night * rooms * nights), check (commission_amount + platform_fee <= total)
);
create index on hotel_offers(referral_id);
create index on hotel_offers(hotel_id, created_at desc);
create unique index one_live_offer_per_room on hotel_offers(referral_id, room_type_id) where status in ('active','accepted');

create table booking_links (
  id uuid primary key default gen_random_uuid(), referral_id uuid not null references referral_requests(id) on delete cascade,
  created_by uuid references users(id), created_at timestamptz not null default now(), expires_at timestamptz not null,
  revoked_at timestamptz, first_opened_at timestamptz, open_count int not null default 0
);
create unique index one_live_link on booking_links(referral_id) where revoked_at is null;

create table bookings (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  referral_id uuid not null references referral_requests(id), offer_id uuid not null references hotel_offers(id),
  referring_hotel_id uuid not null references hotels(id), receiving_hotel_id uuid not null references hotels(id),
  guest_name text not null, guest_phone text not null, guest_email text, guest_note text not null default '',
  rooms int not null, room_type_id uuid not null references room_types(id), check_in date not null, check_out date not null,
  total bigint not null check (total > 0), vat_rate_bps int not null, vat_amount bigint not null,
  status text not null check (status in ('pending_availability','awaiting_payment','paid','confirmed','cancelled','refunded','completed')),
  hold_expires_at timestamptz not null, terms_accepted_at timestamptz not null, terms_version text not null,
  confirmation_ref text, confirmed_at timestamptz, confirmed_by uuid references users(id),
  cancelled_at timestamptz, cancelled_by text, cancel_reason text, completed_at timestamptz, completed_early boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (referring_hotel_id <> receiving_hotel_id)
);
create unique index one_live_booking_per_referral on bookings(referral_id) where status not in ('cancelled','refunded');
create unique index one_live_booking_per_offer on bookings(offer_id) where status not in ('cancelled','refunded');
create index on bookings(referring_hotel_id, created_at desc);
create index on bookings(receiving_hotel_id, created_at desc);
create index on bookings(room_type_id, check_in);
create table booking_events (
  id bigserial primary key, booking_id uuid not null references bookings(id) on delete cascade,
  status text not null, note text, created_at timestamptz not null default now()
);
create index on booking_events(booking_id);

create table payments (
  id uuid primary key default gen_random_uuid(), booking_id uuid not null references bookings(id),
  provider text not null, mode text not null check (mode in ('test','live')), method text, card_last4 text,
  amount bigint not null check (amount > 0), currency text not null default 'SAR',
  status text not null default 'initiated' check (status in ('initiated','succeeded','failed','refunded','partially_refunded')),
  checkout_ref text, provider_ref text, checkout_url text, failure_code text,
  created_at timestamptz not null default now(), settled_at timestamptz
);
create unique index one_successful_payment on payments(booking_id) where status in ('succeeded','partially_refunded');
create unique index one_open_payment on payments(booking_id) where status = 'initiated';
create unique index payment_provider_ref on payments(provider, provider_ref) where provider_ref is not null;
create unique index payment_checkout_ref on payments(provider, checkout_ref) where checkout_ref is not null;
create table payment_events (
  provider text not null, event_id text not null, payment_id uuid references payments(id), outcome text not null,
  received_at timestamptz not null default now(), primary key (provider, event_id)
);
create table refunds (
  id uuid primary key default gen_random_uuid(), payment_id uuid not null references payments(id), booking_id uuid not null references bookings(id),
  amount bigint not null check (amount > 0), reason text not null,
  status text not null default 'pending' check (status in ('pending','succeeded','failed')),
  provider_ref text, created_by uuid references users(id), created_at timestamptz not null default now(), settled_at timestamptz
);
create index on refunds(booking_id);
create unique index one_open_refund on refunds(payment_id) where status = 'pending';

create table commission_settlements (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  kind text not null check (kind in ('commission','payout')), hotel_id uuid not null references hotels(id),
  amount bigint not null, items int not null, reference text not null, mode text not null check (mode in ('test','live')),
  settled_on date not null, created_by uuid references users(id), created_at timestamptz not null default now()
);
create index on commission_settlements(hotel_id);
create table commissions (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  kind text not null default 'referral' check (kind in ('referral','adjustment')),
  booking_id uuid not null references bookings(id), referral_id uuid not null references referral_requests(id),
  referring_hotel_id uuid not null references hotels(id), receiving_hotel_id uuid not null references hotels(id),
  agreement_id uuid not null references commission_agreements(id), terms jsonb not null,
  booking_amount bigint not null, commission_amount bigint not null, platform_fee bigint not null, receiving_net bigint not null,
  status text not null default 'pending' check (status in ('pending','eligible','approved','paid','cancelled','disputed')),
  status_before_dispute text, eligible_at timestamptz, approved_at timestamptz, approved_by uuid references users(id), paid_at timestamptz,
  settlement_id uuid references commission_settlements(id), payout_settlement_id uuid references commission_settlements(id),
  cancel_reason text, created_at timestamptz not null default now(),
  check (booking_amount = commission_amount + platform_fee + receiving_net),
  check (status <> 'paid' or settlement_id is not null)
);
create unique index one_referral_commission on commissions(booking_id) where kind = 'referral';
create index on commissions(referring_hotel_id, status);
create index on commissions(receiving_hotel_id, status);

create table disputes (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  booking_id uuid not null references bookings(id), commission_id uuid references commissions(id),
  hotel_id uuid not null references hotels(id), opened_by uuid references users(id),
  category text not null check (category in ('commission_amount','stay_not_completed','refund','service','other')),
  description text not null, status text not null default 'open' check (status in ('open','under_review','resolved','rejected')),
  resolution text, resolved_by uuid references users(id), resolved_at timestamptz, created_at timestamptz not null default now()
);
create unique index one_open_dispute on disputes(booking_id) where status in ('open','under_review');

create table notifications (
  id bigserial primary key, hotel_id uuid references hotels(id) on delete cascade, permission text,
  type text not null, params jsonb not null default '{}', link text, created_at timestamptz not null default now()
);
create index on notifications(hotel_id, id desc);
create table notification_reads (
  notification_id bigint not null references notifications(id) on delete cascade, user_id uuid not null references users(id) on delete cascade,
  read_at timestamptz not null default now(), primary key (notification_id, user_id)
);
create table email_outbox (
  id bigserial primary key, to_email text not null, subject text not null, body text not null,
  status text not null check (status in ('queued','sent','failed','not_configured')), error text, attempts int not null default 0,
  created_at timestamptz not null default now(), sent_at timestamptz
);

create table audit_logs (
  id bigserial primary key, created_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('user','guest','system','provider')), actor_id uuid, actor_name text not null,
  hotel_id uuid, action text not null, entity text not null, entity_id text, detail jsonb not null default '{}', ip text
);
create index on audit_logs(id desc);
create index on audit_logs(hotel_id);
create function forbid_change() returns trigger language plpgsql as $$ begin raise exception 'audit_logs is append-only'; end $$;
create trigger audit_append_only before update or delete on audit_logs for each row execute function forbid_change();

create table platform_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now(), updated_by uuid references users(id));
create table contact_messages (
  id bigserial primary key, name text not null, email text not null, hotel text, message text not null, created_at timestamptz not null default now()
);
`,
  },
  {
    // Arrival is recorded before departure, and a guest may ask for another hotel instead of the one recommended.
    id: "002_arrival_and_alternative",
    sql: /* sql */ `
alter table bookings add column checked_in_at timestamptz;
alter table referral_requests add column alternative_requested_at timestamptz, add column alternative_note text not null default '';
alter table hotel_offers add column passed_at timestamptz;
`,
  },
  {
    // The guest's discount is part of the agreement and snapshotted on every offer. seen_at is when the referring hotel first opened an offer.
    id: "003_guest_discount",
    sql: /* sql */ `
alter table commission_agreements add column discount_kind text not null default 'percentage' check (discount_kind in ('percentage','fixed_booking','fixed_room_night')),
  add column discount_value bigint not null default 0 check (discount_value >= 0);
alter table commission_agreements add check (discount_kind <> 'percentage' or discount_value <= 10000);
alter table hotel_offers add column list_price bigint, add column discount_amount bigint not null default 0 check (discount_amount >= 0), add column seen_at timestamptz;
alter table hotel_offers add column guest_total bigint generated always as (total - discount_amount) stored;
alter table hotel_offers add check (commission_amount + platform_fee + discount_amount <= total and discount_amount < total);
comment on column hotel_offers.list_price is 'the hotel''s registered room price per night when the offer was made; a discount applies only at or below it';
alter table bookings add column discount_amount bigint not null default 0 check (discount_amount >= 0);
comment on column bookings.total is 'what the guest pays, after discount_amount';
`,
  },
];
