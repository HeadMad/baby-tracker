-- Единый аккаунт: коды привязки Telegram и автоматическое создание профиля.

create table if not exists public.bt_tg_codes (
  code_hash text primary key,
  kind text not null check (kind in ('login', 'link')),
  user_id uuid references auth.users (id) on delete cascade,
  chat_id bigint,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  confirmed_at timestamptz,
  consumed_at timestamptz,
  constraint bt_tg_codes_kind_user
    check ((kind = 'login') or (kind = 'link' and user_id is not null))
);

create index if not exists bt_tg_codes_expires_idx
  on public.bt_tg_codes (expires_at);

-- Коды читает и пишет только сервер (Edge Functions под service-ключом).
alter table public.bt_tg_codes enable row level security;

-- Профиль создаётся сразу при появлении пользователя в auth.users,
-- чтобы вход любым способом (почта, Google, Telegram) попадал в одну запись.
create or replace function public.bt_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.bt_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists bt_on_auth_user_created on auth.users;
create trigger bt_on_auth_user_created
  after insert on auth.users
  for each row execute function public.bt_handle_new_user();

-- Добавляем очистку просроченных кодов в существующую задачу.
create or replace function public.bt_cleanup_expired()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.bt_sync_queue where expires_at < now();
  delete from public.bt_tg_codes where expires_at < now() - interval '1 day';
  update public.bt_restore_jobs
     set status = 'expired'
   where status in ('pending', 'claimed') and expires_at < now();
  delete from public.bt_restore_jobs
   where expires_at < now() - interval '1 day';
$$;
