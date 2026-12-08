create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text not null default '',
  address text not null default '',
  role text not null default 'umum' check (role in ('umum', 'petugas', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.daily_transaction_sequences (
  tanggal date primary key,
  nomor integer not null
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  user_id uuid not null references auth.users (id) on delete restrict,
  bank_id text not null,
  layanan text not null,
  metode text not null,
  metode_key text not null check (metode_key in ('langsung', 'jemput')),
  tanggal_iso date not null,
  jadwal text not null,
  nama text not null,
  wa text not null,
  alamat text not null,
  sampah text not null,
  jenis_sampah text not null,
  berat numeric(8, 2) not null check (berat >= 1),
  berat_aktual numeric(8, 2),
  foto_path text not null,
  catatan text not null default '',
  status text not null check (status in (
    'Menunggu konfirmasi petugas',
    'Menunggu penyerahan sampah',
    'Diterima petugas',
    'Dalam perjalanan',
    'Dalam proses',
    'Selesai',
    'Ditolak'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  drop constraint if exists transactions_status_check;
alter table public.transactions
  add constraint transactions_status_check check (status in (
    'Menunggu konfirmasi petugas',
    'Menunggu penyerahan sampah',
    'Diterima petugas',
    'Dalam perjalanan',
    'Dalam proses',
    'Selesai',
    'Ditolak'
  ));

create index if not exists transactions_user_created_idx
  on public.transactions (user_id, created_at desc);
create index if not exists transactions_status_created_idx
  on public.transactions (status, created_at desc);

create table if not exists public.staff_notifications (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.transactions (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.current_user_role() in ('petugas', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, full_name, phone, address)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'address', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.assign_transaction_code()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_number integer;
begin
  insert into public.daily_transaction_sequences (tanggal, nomor)
  values (new.tanggal_iso, 1)
  on conflict (tanggal)
  do update set nomor = public.daily_transaction_sequences.nomor + 1
  returning nomor into next_number;

  new.kode := 'TRX-' || to_char(new.tanggal_iso, 'YYYYMMDD') || '-' ||
    lpad(next_number::text, greatest(3, length(next_number::text)), '0');
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists set_transaction_code on public.transactions;
create trigger set_transaction_code
  before insert on public.transactions
  for each row execute procedure public.assign_transaction_code();

create or replace function public.notify_staff_of_pickup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.metode_key = 'jemput' then
    insert into public.staff_notifications (transaction_id)
    values (new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists create_pickup_notification on public.transactions;
create trigger create_pickup_notification
  after insert on public.transactions
  for each row execute procedure public.notify_staff_of_pickup();

create or replace function public.touch_transaction_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_transaction_updated_at on public.transactions;
create trigger touch_transaction_updated_at
  before update on public.transactions
  for each row execute procedure public.touch_transaction_updated_at();

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.daily_transaction_sequences enable row level security;
alter table public.staff_notifications enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.transactions from anon, authenticated;
revoke all on public.daily_transaction_sequences from anon, authenticated;
revoke all on public.staff_notifications from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (role) on public.profiles to authenticated;
grant select, insert on public.transactions to authenticated;
grant update (status, berat_aktual) on public.transactions to authenticated;
grant select, update on public.staff_notifications to authenticated;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "transactions_read_owner_or_staff" on public.transactions;
create policy "transactions_read_owner_or_staff"
  on public.transactions for select to authenticated
  using (user_id = (select auth.uid()) or public.is_staff());

drop policy if exists "transactions_insert_owner" on public.transactions;
create policy "transactions_insert_owner"
  on public.transactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.current_user_role() = 'umum'
  );

drop policy if exists "transactions_update_staff" on public.transactions;
create policy "transactions_update_staff"
  on public.transactions for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "notifications_read_staff" on public.staff_notifications;
create policy "notifications_read_staff"
  on public.staff_notifications for select to authenticated
  using (public.is_staff());

drop policy if exists "notifications_update_staff" on public.staff_notifications;
create policy "notifications_update_staff"
  on public.staff_notifications for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-sampah', 'foto-sampah', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "waste_photo_upload_owner" on storage.objects;
create policy "waste_photo_upload_owner"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'foto-sampah'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_role() = 'umum'
  );

drop policy if exists "waste_photo_read_owner_or_staff" on storage.objects;
create policy "waste_photo_read_owner_or_staff"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'foto-sampah'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_staff()
    )
  );

drop policy if exists "waste_photo_delete_owner" on storage.objects;
create policy "waste_photo_delete_owner"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'foto-sampah'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.transactions
      where foto_path = name and user_id = (select auth.uid())
    )
  );

do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  alter publication supabase_realtime add table public.staff_notifications;
exception
  when duplicate_object then null;
end;
$$;
