-- Tradr accounts: everything the database needs.
--
-- To use it: Supabase dashboard > SQL Editor > paste all of this > Run.
-- Running it again is safe. (supabase/setup.test.ts checks every rule below.)
--
-- Who can do what:
--   Signed in   read and write your own progress and your own page, nobody else's
--   Anyone      open one page by its exact name, or report it; there's no way to list them
--   Nothing else gets in: the tables are closed, and the functions below are the only doors.

grant usage on schema public to anon, authenticated;

-- Saved progress ------------------------------------------------------------

create table if not exists public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  rev integer not null default 1, -- goes up by one every time it's saved
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint saves_size check (length(data::text) <= 1500000)
);

-- Pages people share (/u/name) ----------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique,
  card text not null, -- what's on the page, in the same code a /p/ link carries
  shared boolean not null default true, -- theirs to turn off
  hidden boolean not null default false, -- yours: set it to true to take a page down for good
  updated_at timestamptz not null default now(),
  renames integer not null default 0, -- how many times it's changed name on this day:
  renamed_on date not null default (now() at time zone 'utc')::date,
  constraint profiles_username check (username ~ '^[a-z0-9_]{3,20}$' and username ~ '[a-z]'),
  -- Nobody gets to look like they speak for Tradr.
  constraint profiles_reserved check (
    username !~ '(tradr|admin|official|moderator)'
    and username not in ('support', 'help', 'staff', 'team', 'mod', 'system', 'security', 'privacy', 'terms', 'root', 'null', 'undefined')
  ),
  constraint profiles_card check (length(card) <= 400 and card ~ '^[0-9]{1,2}~[-A-Za-z0-9~._!*''()%]+$')
);

-- Reports, for you to look at: Table Editor > reports. Each name a page is
-- reported under gets a line of its own, so changing it afterwards doesn't hide
-- anything. There's nothing here about who sent them.

create table if not exists public.reports (
  profile uuid not null references public.profiles on delete cascade,
  reason text not null,
  day date not null default (now() at time zone 'utc')::date,
  username text not null,
  name text not null, -- as it's written in a link, so %20 is a space
  times integer not null default 1,
  primary key (profile, reason, day, username, name),
  constraint reports_reason check (reason in ('name', 'pretending', 'other'))
);

-- Usernames nobody can take. Taking a page down adds the one it has, and it stays
-- here even if the account is deleted. You can add others yourself.

create table if not exists public.blocked_usernames (
  id bigint generated always as identity primary key,
  username text not null,
  profile uuid, -- the page that was taken down, or empty if you added this one
  since date not null default (now() at time zone 'utc')::date,
  unique (username, profile),
  constraint blocked_usernames_lower_case check (username = lower(username))
);

-- The name on a page. It comes after ten numbers.
create or replace function public.name_on(card text)
returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(card, '^([^~]*~){10}', '')
$$;

create or replace function public.guard_names()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date; -- current_date would follow the time zone the app asks for
begin
  if (tg_op = 'INSERT' or new.username <> old.username)
    and exists (select from public.blocked_usernames b where b.username = new.username) then
    raise check_violation using message = 'That name was taken down';
  end if;
  if tg_op = 'INSERT' then
    return new;
  end if;

  -- Ten changes of name a day, so nobody can bury a report under made-up ones.
  -- After that a username has to wait, and the page stays as it is until tomorrow.
  if new.username <> old.username or public.name_on(new.card) <> public.name_on(old.card) then
    if old.renamed_on < today then
      new.renames := 1;
      new.renamed_on := today;
    elsif old.renames < 10 then
      new.renames := old.renames + 1;
    elsif new.username <> old.username then
      raise sqlstate 'TR010' using message = 'Renamed too often today';
    else
      new.card := old.card;
    end if;
  end if;

  if new.hidden and not old.hidden then
    insert into public.blocked_usernames (username, profile) values (old.username, old.id) on conflict do nothing;
  elsif old.hidden and not new.hidden then -- you changed your mind
    delete from public.blocked_usernames where username = old.username and profile = old.id;
  end if;
  return new;
end
$$;

create or replace trigger guard_names before insert or update of username, card, hidden on public.profiles
  for each row execute function public.guard_names();

-- Close the tables, then open only your own row -----------------------------

alter table public.saves enable row level security;
alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_usernames enable row level security;

revoke all on public.saves, public.profiles, public.reports, public.blocked_usernames from public, anon, authenticated;
grant select, insert, update on public.saves to authenticated;
grant select, insert (id, username, card), update (username, card, shared, updated_at) on public.profiles to authenticated;

drop policy if exists "Your own progress" on public.saves;
create policy "Your own progress" on public.saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Your own page" on public.profiles;
create policy "Your own page" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- For people who are signed in ----------------------------------------------

-- Your page, and your progress if it isn't the copy you already have (`seen`).
create or replace function public.load_save(seen integer)
returns table (rev integer, data jsonb, username text, shared boolean)
language sql stable security invoker set search_path = ''
as $$
  select s.rev, case when s.rev <> seen then s.data end, p.username, p.shared
  from (select auth.uid() as id) me
  left join public.saves s on s.user_id = me.id
  left join public.profiles p on p.id = me.id
$$;

-- Saves your progress and answers with its new number. If another device saved
-- first it changes nothing and answers null: the app fetches that copy, puts the
-- two together, and tries again.
create or replace function public.store_save(progress jsonb, seen integer, page text)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  saved integer;
begin
  if seen = 0 then
    insert into public.saves (user_id, data) values (auth.uid(), progress)
    on conflict (user_id) do nothing
    returning rev into saved;
  else
    update public.saves set data = progress, rev = rev + 1, updated_at = now()
    where user_id = auth.uid() and rev = seen
    returning rev into saved;
  end if;
  if saved is not null then
    update public.profiles set card = page, updated_at = now() where id = auth.uid() and card <> page;
  end if;
  return saved;
end
$$;

-- Takes a name for your page, or changes it: 'ok', 'taken', 'not allowed' or 'too often'.
create or replace function public.claim_username(wanted text, page text)
returns text
language plpgsql security invoker set search_path = ''
as $$
begin
  insert into public.profiles (id, username, card) values (auth.uid(), lower(wanted), page)
  on conflict (id) do update set username = excluded.username, card = excluded.card, updated_at = now();
  return 'ok';
exception
  when unique_violation then return 'taken';
  when check_violation then return 'not allowed';
  when sqlstate 'TR010' then return 'too often';
end
$$;

-- Turns your page off, or back on.
create or replace function public.share_page(visible boolean)
returns void
language sql security invoker set search_path = ''
as $$
  update public.profiles set shared = visible, updated_at = now() where id = auth.uid()
$$;

-- Deletes your account and everything saved with it. Supabase's log of sign-ins
-- isn't tied to the account, and has the email address in it, so that's cleared
-- too. If the log ever can't be reached, the account still goes.
create or replace function public.delete_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  begin
    delete from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text;
  exception when others then null;
  end;
  delete from auth.users where id = auth.uid();
end
$$;

-- For anyone ----------------------------------------------------------------

-- What's on one page, by its exact name.
create or replace function public.public_profile(who text)
returns text
language sql stable security definer set search_path = ''
as $$
  select card from public.profiles where username = lower(who) and shared and not hidden
$$;

create or replace function public.report_profile(who text, why text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.reports as r (profile, reason, username, name)
  select p.id, why, p.username, public.name_on(p.card)
  from public.profiles p
  where p.username = lower(who) and p.shared and not p.hidden
  on conflict (profile, reason, day, username, name) do update set times = least(r.times + 1, 9999)
$$;

-- Supabase's Security Advisor points out that delete_account, public_profile and
-- report_profile run with extra rights. They're meant to: each one does a single
-- fixed thing, and delete_account can only ever delete the person calling it.
revoke execute on function
  public.load_save(integer), public.store_save(jsonb, integer, text), public.claim_username(text, text),
  public.share_page(boolean), public.delete_account(), public.public_profile(text), public.report_profile(text, text),
  public.name_on(text), public.guard_names()
from public, anon, authenticated;
grant execute on function
  public.load_save(integer), public.store_save(jsonb, integer, text), public.claim_username(text, text),
  public.share_page(boolean), public.delete_account()
to authenticated;
grant execute on function public.public_profile(text), public.report_profile(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
