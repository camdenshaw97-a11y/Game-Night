-- Game Night player profiles: the whole database.
-- Paste all of this into Supabase > SQL Editor > New query, and press Run. It is safe to run again:
-- it only adds what is missing and replaces the functions. The last query prints the results key
-- that the game servers need (RESULTS_KEY on Render).
--
-- Nothing can be read or written straight from the tables (row level security is on and there are
-- no policies). Everything goes through the gn_* functions below, which check PINs, sign-in
-- sessions and the results key themselves. Functions answer { "error": "..." } instead of failing.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.gn_profiles (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  name_key     text not null unique,            -- lower-case name, so names are unique
  emoji        text not null default '🙂',
  pin_hash     text,                            -- bcrypt; null when the profile only uses email/Google
  auth_user    uuid unique,                     -- Supabase Auth user (email or Google), when linked
  fails        int  not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now()
);
-- Profile picture: a small square JPEG/WebP (about 96 px) as a data: URL, or null for the emoji.
alter table public.gn_profiles add column if not exists photo text;
-- Signing in by text makes a separate Supabase Auth user from signing in by email, so a profile
-- can have one of each. auth_user is the email/Google one, phone_user the text-message one.
alter table public.gn_profiles add column if not exists phone_user uuid unique;

create table if not exists public.gn_sessions (
  token_hash text primary key,                  -- sha256 of the token a phone keeps
  profile_id uuid not null references public.gn_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used  timestamptz not null default now()
);
create table if not exists public.gn_matches (
  id        bigserial primary key,
  game      text not null,
  room      text,
  kind      text not null default 'versus',     -- versus | coop | fun
  has_bots  boolean not null default false,
  humans    int not null default 0,
  meta      jsonb not null default '{}'::jsonb,
  played_at timestamptz not null default now()
);
create table if not exists public.gn_results (
  match_id   bigint not null references public.gn_matches(id) on delete cascade,
  profile_id uuid not null references public.gn_profiles(id) on delete cascade,
  won        boolean,                           -- null in "fun" games, which have no winner
  team       text,
  score      numeric,
  place      int,
  stats      jsonb not null default '{}'::jsonb, -- numbers only: { "money": 12400, "hits": 9 }
  primary key (match_id, profile_id)
);
create index if not exists gn_results_profile on public.gn_results(profile_id);
create index if not exists gn_matches_game on public.gn_matches(game, played_at);
create table if not exists public.gn_config (k text primary key, v text not null);
insert into public.gn_config(k, v) values ('results_key', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (k) do nothing;

alter table public.gn_profiles enable row level security;
alter table public.gn_sessions enable row level security;
alter table public.gn_matches  enable row level security;
alter table public.gn_results  enable row level security;
alter table public.gn_config   enable row level security;
revoke all on public.gn_profiles, public.gn_sessions, public.gn_matches, public.gn_results, public.gn_config from anon, authenticated;
revoke all on sequence public.gn_matches_id_seq from anon, authenticated;

/* ------------------------------------------------------------------ helpers */

create or replace function public.gn_hash(t text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(coalesce(t, ''), 'sha256'), 'hex')
$$;

create or replace function public.gn_clean_name(n text) returns text
language sql immutable as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(n, ''), '[[:cntrl:]<>"]', '', 'g'), '\s+', ' ', 'g')), 16)
$$;

create or replace function public.gn_clean_emoji(e text) returns text
language sql immutable as $$
  select coalesce(nullif(left(btrim(regexp_replace(coalesce(e, ''), '[[:cntrl:]<>"a-zA-Z0-9]', '', 'g')), 16), ''), '🙂')
$$;

create or replace function public.gn_profile_json(p public.gn_profiles) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'emoji', p.emoji, 'photo', p.photo,
    'has_pin', p.pin_hash is not null, 'has_login', p.auth_user is not null or p.phone_user is not null,
    'has_email', p.auth_user is not null, 'has_phone', p.phone_user is not null, 'since', p.created_at)
$$;

-- Who a phone's token belongs to (null if signed out or unknown).
create or replace function public.gn_who(p_token text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid;
begin
  if p_token is null or length(p_token) < 20 then return null; end if;
  update gn_sessions set last_used = now() where token_hash = gn_hash(p_token) returning profile_id into pid;
  return pid;
end $$;

create or replace function public.gn_new_session(pid uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into gn_sessions(token_hash, profile_id) values (gn_hash(t), pid);
  return t;
end $$;

create or replace function public.gn_err(m text) returns jsonb language sql immutable as $$ select jsonb_build_object('error', m) $$;

/* ------------------------------------------------------- signing in and out */

-- Make a profile with a name, an emoji and a 4-digit PIN.
create or replace function public.gn_create(p_name text, p_emoji text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare n text := gn_clean_name(p_name); r gn_profiles;
begin
  if length(n) < 1 then return gn_err('Type a name first.'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return gn_err('The PIN must be 4 numbers.'); end if;
  if exists (select 1 from gn_profiles where name_key = lower(n)) then return gn_err('That name is taken. Sign in instead, or pick another name.'); end if;
  insert into gn_profiles(name, name_key, emoji, pin_hash)
    values (n, lower(n), gn_clean_emoji(p_emoji), extensions.crypt(p_pin, extensions.gen_salt('bf')))
    returning * into r;
  return jsonb_build_object('token', gn_new_session(r.id), 'profile', gn_profile_json(r));
end $$;

-- Sign in with a name and PIN. Five wrong PINs in a row lock the profile for 15 minutes.
create or replace function public.gn_login(p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r gn_profiles;
begin
  select * into r from gn_profiles where name_key = lower(gn_clean_name(p_name));
  if r.id is null then return gn_err('No profile with that name.'); end if;
  if r.pin_hash is null then return gn_err('This profile signs in with email or Google.'); end if;
  if r.locked_until is not null and r.locked_until > now() then return gn_err('Too many wrong PINs. Try again in 15 minutes.'); end if;
  if p_pin is null or extensions.crypt(p_pin, r.pin_hash) <> r.pin_hash then
    update gn_profiles set
      locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' else null end,
      fails = case when fails + 1 >= 5 then 0 else fails + 1 end
      where id = r.id;
    return gn_err('Wrong PIN.');
  end if;
  update gn_profiles set fails = 0, locked_until = null where id = r.id;
  return jsonb_build_object('token', gn_new_session(r.id), 'profile', gn_profile_json(r));
end $$;

-- True when the caller signed in to Supabase Auth with a texted code (no email on that login).
create or replace function public.gn_by_phone() returns boolean
language sql stable as $$
  select coalesce(auth.jwt()->>'phone', '') <> '' and coalesce(auth.jwt()->>'email', '') = ''
$$;

-- Email, text or Google: the caller is signed in to Supabase Auth (their access token is sent along).
-- Gives back a Game Night token for the profile linked to that login. With no linked profile it
-- makes one when a name is given, or says { "needs": "profile" }.
create or replace function public.gn_auth_session(p_name text default null, p_emoji text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); r gn_profiles; n text := gn_clean_name(p_name);
begin
  if uid is null then return gn_err('Sign-in expired. Try again.'); end if;
  select * into r from gn_profiles where auth_user = uid or phone_user = uid;
  if r.id is null then
    if length(n) < 1 then return jsonb_build_object('needs', 'profile'); end if;
    if exists (select 1 from gn_profiles where name_key = lower(n)) then return gn_err('That name is taken. If it is yours, sign in with its PIN, then link this login.'); end if;
    insert into gn_profiles(name, name_key, emoji, auth_user, phone_user)
      values (n, lower(n), gn_clean_emoji(p_emoji), case when not gn_by_phone() then uid end, case when gn_by_phone() then uid end)
      returning * into r;
  end if;
  return jsonb_build_object('token', gn_new_session(r.id), 'profile', gn_profile_json(r));
end $$;

-- Link the email, phone or Google login the caller is signed in with to the profile the token belongs to.
create or replace function public.gn_link_auth(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); pid uuid := gn_who(p_token); r gn_profiles;
begin
  if uid is null then return gn_err('Sign-in expired. Try again.'); end if;
  if pid is null then return gn_err('Sign in to your profile first.'); end if;
  if exists (select 1 from gn_profiles where (auth_user = uid or phone_user = uid) and id <> pid) then return gn_err('That login already belongs to another profile.'); end if;
  if gn_by_phone() then update gn_profiles set phone_user = uid where id = pid returning * into r;
  else update gn_profiles set auth_user = uid where id = pid returning * into r; end if;
  return jsonb_build_object('profile', gn_profile_json(r));
end $$;

-- Forgot the PIN: the caller just proved they own the email or phone on a profile (the code we
-- sent signed them in to Supabase Auth), so they can set a new PIN without the old one. It also
-- lifts the wrong-PIN lock, and signs this phone in. Other phones stay signed in, because games
-- opened on them still need their token to save results.
create or replace function public.gn_reset_pin(p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := auth.uid(); r gn_profiles;
begin
  if uid is null then return gn_err('That code ran out. Ask for a new one.'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return gn_err('The PIN must be 4 numbers.'); end if;
  update gn_profiles set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')), fails = 0, locked_until = null
    where auth_user = uid or phone_user = uid returning * into r;
  if r.id is null then return gn_err('That isn''t connected to a profile, so it can''t reset a PIN.'); end if;
  return jsonb_build_object('token', gn_new_session(r.id), 'profile', gn_profile_json(r));
end $$;

create or replace function public.gn_me(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r gn_profiles;
begin
  select * into r from gn_profiles where id = gn_who(p_token);
  if r.id is null then return gn_err('signed out'); end if;
  return jsonb_build_object('profile', gn_profile_json(r));
end $$;

-- Change your name, emoji or PIN. Leave any of them null to keep it.
create or replace function public.gn_update(p_token text, p_name text, p_emoji text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid := gn_who(p_token); n text := gn_clean_name(p_name); r gn_profiles;
begin
  if pid is null then return gn_err('Sign in first.'); end if;
  if length(n) > 0 and exists (select 1 from gn_profiles where name_key = lower(n) and id <> pid) then return gn_err('That name is taken.'); end if;
  if p_pin is not null and p_pin <> '' and p_pin !~ '^[0-9]{4}$' then return gn_err('The PIN must be 4 numbers.'); end if;
  update gn_profiles set
    name = case when length(n) > 0 then n else name end,
    name_key = case when length(n) > 0 then lower(n) else name_key end,
    emoji = case when p_emoji is not null and p_emoji <> '' then gn_clean_emoji(p_emoji) else emoji end,
    pin_hash = case when p_pin ~ '^[0-9]{4}$' then extensions.crypt(p_pin, extensions.gen_salt('bf')) else pin_hash end
    where id = pid returning * into r;
  return jsonb_build_object('profile', gn_profile_json(r));
end $$;

-- Set or remove (p_photo null or '') your profile picture. Only small JPEG/WebP/PNG data: URLs.
create or replace function public.gn_set_photo(p_token text, p_photo text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid := gn_who(p_token); r gn_profiles; ph text := nullif(btrim(coalesce(p_photo, '')), '');
begin
  if pid is null then return gn_err('Sign in first.'); end if;
  if ph is not null and (length(ph) > 30000 or ph !~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$') then
    return gn_err('That picture didn''t work. Try another one.');
  end if;
  update gn_profiles set photo = ph where id = pid returning * into r;
  return jsonb_build_object('profile', gn_profile_json(r));
end $$;

create or replace function public.gn_logout(p_token text) returns jsonb
language sql security definer set search_path = public, extensions as $$
  delete from gn_sessions where token_hash = gn_hash(p_token);
  select '{}'::jsonb;
$$;

-- Delete your profile and every stat it has. There is no undo.
create or replace function public.gn_delete(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare pid uuid := gn_who(p_token);
begin
  if pid is null then return gn_err('Sign in first.'); end if;
  delete from gn_profiles where id = pid;
  delete from gn_matches m where not exists (select 1 from gn_results r where r.match_id = m.id);
  return '{}'::jsonb;
end $$;

/* ------------------------------------------------- results from the games */

-- A game's server sends this when a game ends. p_match:
-- { game, room, kind: versus|coop|fun, bots: bool, humans: n, meta: {},
--   players: [ { gnp: token, won: bool|null, team, score, place, stats: { key: number } } ] }
-- Players without a known token are skipped. Nothing is saved when nobody has a profile.
create or replace function public.gn_record(p_key text, p_match jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare mid bigint; pl jsonb; pid uuid; seen uuid[] := '{}'; good jsonb := '[]'::jsonb; st jsonb;
begin
  if p_key is null or p_key <> (select v from gn_config where k = 'results_key') then return gn_err('bad key'); end if;
  for pl in select * from jsonb_array_elements(coalesce(p_match->'players', '[]'::jsonb)) loop
    pid := gn_who(pl->>'gnp');
    if pid is not null and not (pid = any(seen)) then
      seen := seen || pid;
      select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into st
        from jsonb_each(case when jsonb_typeof(pl->'stats') = 'object' then pl->'stats' else '{}'::jsonb end)
        where jsonb_typeof(value) = 'number';
      good := good || jsonb_build_object('pid', pid, 'won', pl->'won', 'team', pl->>'team',
        'score', case when jsonb_typeof(pl->'score') = 'number' then pl->'score' end,
        'place', case when jsonb_typeof(pl->'place') = 'number' then pl->'place' end, 'stats', st);
    end if;
  end loop;
  if jsonb_array_length(good) = 0 then return jsonb_build_object('saved', 0); end if;
  insert into gn_matches(game, room, kind, has_bots, humans, meta)
    values (left(p_match->>'game', 24), left(p_match->>'room', 8),
            case when p_match->>'kind' in ('versus', 'coop', 'fun') then p_match->>'kind' else 'versus' end,
            coalesce((p_match->>'bots')::boolean, false), coalesce((p_match->>'humans')::int, 0),
            case when jsonb_typeof(p_match->'meta') = 'object' then p_match->'meta' else '{}'::jsonb end)
    returning id into mid;
  insert into gn_results(match_id, profile_id, won, team, score, place, stats)
    select mid, (g->>'pid')::uuid,
      case when jsonb_typeof(g->'won') = 'boolean' then (g->>'won')::boolean end,
      left(g->>'team', 24), (g->>'score')::numeric, (g->>'place')::int, g->'stats'
    from jsonb_array_elements(good) g;
  return jsonb_build_object('saved', jsonb_array_length(good), 'match', mid);
end $$;

/* --------------------------------------------------------- reading stats */

-- One row per game for one profile: played, wins, bot games, best streak, last played,
-- and for every number a game reports, its total and best.
create or replace function public.gn_game_stats(pid uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  with r as (
    select m.game, m.kind, m.has_bots, m.played_at, x.won, x.score, x.stats, m.id
    from gn_results x join gn_matches m on m.id = x.match_id where x.profile_id = pid
  ), streaks as (
    select game, max(n) best from (
      select game, count(*) n from (
        select game, won, row_number() over (partition by game order by played_at, id)
                        - row_number() over (partition by game, won order by played_at, id) grp
        from r where won is not null) s
      where won group by game, grp) t
    group by game
  ), cur as (
    select game, count(*) n from (
      select game, won, played_at, id,
        max(case when won then null else played_at end) over (partition by game) last_loss
      from r where won is not null) s
    where won and (last_loss is null or played_at > last_loss) group by game
  ), nums as (
    select game, key, sum(value::text::numeric) total, max(value::text::numeric) best, min(value::text::numeric) low
    from r, jsonb_each(r.stats) where jsonb_typeof(value) = 'number' group by game, key
  )
  select coalesce(jsonb_object_agg(g.game, jsonb_build_object(
      'kind', g.kind, 'played', g.played, 'wins', g.wins, 'decided', g.decided,
      'bot_played', g.bot_played, 'bot_wins', g.bot_wins,
      'best_score', g.best_score, 'last', g.last,
      'best_streak', coalesce((select best from streaks s where s.game = g.game), 0),
      'streak', coalesce((select n from cur c where c.game = g.game), 0),
      'nums', coalesce((select jsonb_object_agg(key, jsonb_build_object('total', total, 'best', best, 'low', low)) from nums n where n.game = g.game), '{}'::jsonb)
    )), '{}'::jsonb)
  from (
    select game, max(kind) kind, count(*) played, count(*) filter (where won) wins,
      count(*) filter (where won is not null) decided,
      count(*) filter (where has_bots) bot_played, count(*) filter (where has_bots and won) bot_wins,
      max(score) best_score, max(played_at) last
    from r group by game
  ) g
$$;

-- Everyone, for the profile list.
create or replace function public.gn_list() returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.last desc nulls last, t.name), '[]'::jsonb) from (
    select p.id, p.name, p.emoji, p.photo, count(x.match_id) played, count(x.match_id) filter (where x.won) wins,
      count(distinct m.game) games, max(m.played_at) last
    from gn_profiles p left join gn_results x on x.profile_id = p.id left join gn_matches m on m.id = x.match_id
    group by p.id) t
$$;

-- One profile: who they are, their stats in every game, and their last 15 games.
create or replace function public.gn_profile(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select case when p.id is null then gn_err('No such profile.') else jsonb_build_object(
    'profile', jsonb_build_object('id', p.id, 'name', p.name, 'emoji', p.emoji, 'photo', p.photo, 'since', p.created_at),
    'games', gn_game_stats(p.id),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('game', z.game, 'kind', z.kind, 'won', z.won, 'score', z.score,
                 'place', z.place, 'bots', z.has_bots, 'humans', z.humans, 'at', z.played_at,
                 'with', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'emoji', q.emoji)), '[]'::jsonb)
                          from gn_results y join gn_profiles q on q.id = y.profile_id where y.match_id = z.id and y.profile_id <> p.id))
               order by z.played_at desc, z.id desc)
             from (select m.*, x.won, x.score, x.place from gn_results x join gn_matches m on m.id = x.match_id
                   where x.profile_id = p.id order by m.played_at desc, m.id desc limit 15) z), '[]'::jsonb)
  ) end
  from (select 1) one left join gn_profiles p on p.id = p_id
$$;

-- Two profiles side by side, plus their head-to-head record in games they played together.
create or replace function public.gn_compare(p_a uuid, p_b uuid) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object('a', gn_profile(p_a)->'profile', 'b', gn_profile(p_b)->'profile',
    'a_games', gn_game_stats(p_a), 'b_games', gn_game_stats(p_b),
    'together', coalesce((select jsonb_object_agg(game, jsonb_build_object('played', n, 'a_won', aw, 'b_won', bw, 'both_won', both_w, 'last', last))
      from (select m.game, count(*) n,
              count(*) filter (where a.won and not coalesce(b.won, false)) aw,
              count(*) filter (where b.won and not coalesce(a.won, false)) bw,
              count(*) filter (where a.won and b.won) both_w, max(m.played_at) last
            from gn_results a join gn_results b on b.match_id = a.match_id and b.profile_id = p_b
            join gn_matches m on m.id = a.match_id
            where a.profile_id = p_a group by m.game) h), '{}'::jsonb))
$$;

-- The leaderboard for one game (or every game with p_game = 'all').
create or replace function public.gn_leaderboard(p_game text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.wins desc, t.rate desc, t.played desc, t.name), '[]'::jsonb) from (
    select p.id, p.name, p.emoji, p.photo, count(*) played, count(*) filter (where x.won) wins,
      count(*) filter (where x.won is not null) decided,
      count(*) filter (where m.has_bots) bot_played, count(*) filter (where m.has_bots and x.won) bot_wins,
      round(100.0 * count(*) filter (where x.won) / greatest(count(*) filter (where x.won is not null), 1)) rate,
      max(x.score) best_score, max(m.played_at) last
    from gn_results x join gn_matches m on m.id = x.match_id join gn_profiles p on p.id = x.profile_id
    where p_game = 'all' or m.game = p_game
    group by p.id) t
$$;

/* ---------------------------------------------------------------- access */

revoke all on function public.gn_who(text), public.gn_new_session(uuid), public.gn_game_stats(uuid) from public, anon, authenticated;
grant execute on function
  public.gn_create(text, text, text), public.gn_login(text, text), public.gn_auth_session(text, text),
  public.gn_link_auth(text), public.gn_reset_pin(text), public.gn_me(text), public.gn_update(text, text, text, text), public.gn_set_photo(text, text),
  public.gn_logout(text), public.gn_delete(text), public.gn_record(text, jsonb),
  public.gn_list(), public.gn_profile(uuid), public.gn_compare(uuid, uuid), public.gn_leaderboard(text)
  to anon, authenticated;

-- The results key. Copy it into Render as RESULTS_KEY (see the README).
select v as results_key from public.gn_config where k = 'results_key';
