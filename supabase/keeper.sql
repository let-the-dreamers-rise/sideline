-- Sideline keeper: Postgres holds the opted-in watches and calls the Vercel tick every minute.
-- Apply to any Supabase project (free tier works). Replace :KEEPER_SECRET with the KEEPER_SECRET env value.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists sideline;
create table if not exists sideline.config (k text primary key, v text not null);
create table if not exists sideline.watches (
  endpoint text primary key,                 -- browser push endpoint (one row per device)
  owner text not null,                       -- wallet address being watched
  sub jsonb not null,                        -- push subscription keys
  default_rule text not null default 'drop:12',
  rules jsonb not null default '{}'::jsonb,  -- per-position rule codes
  state jsonb not null default '{}'::jsonb,  -- per-position keeper state (armed, fired, last 3 min of bids)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  checked_at timestamptz,
  alerts_sent int not null default 0
);
create table if not exists sideline.ticks (id bigserial primary key, at timestamptz not null default now(), watches int, positions int, fired int, ms int);
alter table sideline.config enable row level security;
alter table sideline.watches enable row level security;
alter table sideline.ticks enable row level security;
revoke all on schema sideline from anon, authenticated;
insert into sideline.config(k, v) values ('secret', ':KEEPER_SECRET') on conflict (k) do update set v = excluded.v;

-- Public surface: only these functions. Reads of watches need the keeper secret.
create or replace function public.sideline_watch(p_owner text, p_sub jsonb, p_default text, p_rules jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_owner !~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$' then raise exception 'bad owner'; end if;
  if coalesce(p_sub->>'endpoint','') !~ '^https://' or length(p_sub::text) > 2000 or length(p_rules::text) > 8000 then raise exception 'bad subscription'; end if;
  insert into sideline.watches(endpoint, owner, sub, default_rule, rules)
  values (p_sub->>'endpoint', p_owner, p_sub, coalesce(p_default,'drop:12'), coalesce(p_rules,'{}'::jsonb))
  on conflict (endpoint) do update set owner = excluded.owner, sub = excluded.sub, default_rule = excluded.default_rule, rules = excluded.rules,
    state = case when sideline.watches.owner = excluded.owner then sideline.watches.state else '{}'::jsonb end, updated_at = now();
  if (select count(*) from sideline.watches where sub ? 'endpoint') > 500 then raise exception 'keeper full'; end if;
end $$;

create or replace function public.sideline_unwatch(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  update sideline.watches set sub = '{}'::jsonb, rules = '{}'::jsonb, state = '{}'::jsonb, updated_at = now() where endpoint = p_endpoint $$;

create or replace function public.sideline_due(p_secret text)
returns setof sideline.watches language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is distinct from (select v from sideline.config where k = 'secret') then raise exception 'denied'; end if;
  return query select * from sideline.watches where sub ? 'endpoint' order by checked_at nulls first limit 25;
end $$;

create or replace function public.sideline_save(p_secret text, p_endpoint text, p_state jsonb, p_sent int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is distinct from (select v from sideline.config where k = 'secret') then raise exception 'denied'; end if;
  update sideline.watches set state = p_state, checked_at = now(), alerts_sent = alerts_sent + coalesce(p_sent,0) where endpoint = p_endpoint;
end $$;

create or replace function public.sideline_tick_log(p_secret text, p_watches int, p_positions int, p_fired int, p_ms int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is distinct from (select v from sideline.config where k = 'secret') then raise exception 'denied'; end if;
  insert into sideline.ticks(watches, positions, fired, ms) values (p_watches, p_positions, p_fired, p_ms);
  delete from sideline.ticks where at < now() - interval '3 days';
end $$;

create or replace function public.sideline_stats()
returns json language sql security definer set search_path = '' as $$
  select json_build_object(
    'watches', (select count(*) from sideline.watches where sub ? 'endpoint'),
    'alertsSent', (select coalesce(sum(alerts_sent),0) from sideline.watches),
    'lastTick', (select max(at) from sideline.ticks),
    'ticks24h', (select count(*) from sideline.ticks where at > now() - interval '24 hours'),
    'last', (select row_to_json(t) from (select at, watches, positions, fired, ms from sideline.ticks order by id desc limit 1) t)
  ) $$;

revoke all on function public.sideline_watch(text,jsonb,text,jsonb), public.sideline_unwatch(text), public.sideline_due(text),
  public.sideline_save(text,text,jsonb,int), public.sideline_tick_log(text,int,int,int,int), public.sideline_stats() from public;
grant execute on function public.sideline_watch(text,jsonb,text,jsonb), public.sideline_unwatch(text), public.sideline_due(text),
  public.sideline_save(text,text,jsonb,int), public.sideline_tick_log(text,int,int,int,int), public.sideline_stats() to anon, authenticated;

-- The heartbeat: every minute, Postgres calls the keeper tick on Vercel.
select cron.schedule('sideline-keeper', '* * * * *', $$
  select net.http_post(
    url := 'https://sideline-smoky.vercel.app/api/keeper/tick',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-keeper-secret', (select v from sideline.config where k = 'secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000)
$$);
