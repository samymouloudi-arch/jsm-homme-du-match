-- Vote homme du match, La JSM. À coller en entier dans Supabase > SQL Editor > Run.
-- On peut le relancer sans perdre les votes. Le résultat affiché à la fin est ton code admin.
create schema if not exists jsm;
revoke all on schema jsm from public;

create table if not exists jsm.matches (m int primary key, closes timestamptz not null, hs int, as_ int);
create table if not exists jsm.players (p text primary key);
create table if not exists jsm.votes (m int not null references jsm.matches, voter uuid not null, id text not null unique,
  p text not null references jsm.players, t timestamptz not null default now(), primary key (m, voter));
create table if not exists jsm.videos (m int primary key references jsm.matches, url text not null);
create table if not exists jsm.clips (id text primary key, m int not null references jsm.matches, p text references jsm.players, u text not null, t timestamptz not null default now());
create table if not exists jsm.admin (one boolean primary key default true check (one), code text not null);
alter table jsm.matches enable row level security; alter table jsm.players enable row level security;
alter table jsm.votes enable row level security;   alter table jsm.videos enable row level security;
alter table jsm.clips enable row level security;   alter table jsm.admin enable row level security;

insert into jsm.admin(code) values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) on conflict do nothing;
insert into jsm.players(p) values ('Vicken Sarkissian'),('Ryan Zidane'),('Zaki Mouloudi'),('Nabih El-Helou'),('Sebastien Mehalli'),('Yanis Mouazer'),('Midrar Mehalli'),
  ('Gabriel Lauture'),('Enzo Scatolin'),('Jonathan Venne'),('Laurent Dulyx'),('Samy Mouloudi'),('Elias Zidane'),('Vincent Toupin') on conflict do nothing;
-- Fermeture : le lendemain du match à minuit (fin de journée), heure de Montréal ; matchs déjà joués : fin du 22 décembre 2026.
insert into jsm.matches(m, closes, hs, as_)
  select v.m, (greatest(to_date(v.m::text, 'YYYYMMDD'), date '2026-12-21') + 2)::timestamp at time zone 'America/Toronto', v.hs, v.as_
  from (values (20261102,5,1),(20261123,3,3),(20261207,4,2),(20261214,0,3),(20261221,null,null),(20270104,null,null),(20270111,null,null),(20270118,null,null),
    (20270125,null,null),(20270201,null,null),(20270208,null,null),(20270215,null,null),(20270222,null,null),(20270301,null,null),(20270315,null,null)) v(m,hs,as_)
  on conflict do nothing;
insert into jsm.videos(m, url) values (20261221, 'https://youtu.be/TUf6t_X4oAg') on conflict do nothing;

-- Ouverture : au début du match, heure de Montréal (vdmsl.com). Vide : déjà ouvert.
alter table jsm.matches add column if not exists opens timestamptz;
update jsm.matches k set opens = (to_date(v.m::text, 'YYYYMMDD') + make_interval(hours => v.h)) at time zone 'America/Toronto'
  from (values (20270104,20),(20270111,21),(20270118,22),(20270125,20),(20270201,22),(20270208,22),(20270215,19),(20270222,23),(20270301,22),(20270315,19)) v(m,h) where k.m = v.m;

create or replace function public.jsm_state(p_voter uuid) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'votes',   (select coalesce(json_agg(json_build_object('id', id, 'm', m, 'p', p, 't', floor(extract(epoch from t)*1000), 'mine', voter = p_voter) order by t), '[]') from jsm.votes),
    'videos',  (select coalesce(json_agg(json_build_object('id', m::text, 'url', url)), '[]') from jsm.videos),
    'clips',   (select coalesce(json_agg(json_build_object('id', id, 'm', m, 'p', p, 'u', u, 't', floor(extract(epoch from t)*1000)) order by t), '[]') from jsm.clips),
    'matches', (select json_agg(json_build_object('id', m::text, 'hs', hs, 'as', as_, 'closes', floor(extract(epoch from closes)*1000)) order by m) from jsm.matches))
$$;

create or replace function public.jsm_vote(p_voter uuid, p_id text, p_m int, p_p text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_voter is null or p_id !~ '^[a-z0-9]{8,32}$' or not exists (select 1 from jsm.players where p = p_p) then raise exception 'invalid'; end if;
  if not exists (select 1 from jsm.matches where m = p_m and closes > now() and (opens is null or opens <= now())) then raise exception 'closed'; end if;
  if (select count(*) from jsm.votes where m = p_m and voter <> p_voter) >= 200 then raise exception 'full'; end if;
  insert into jsm.votes(m, voter, id, p) values (p_m, p_voter, p_id, p_p)
    on conflict (m, voter) do update set id = excluded.id, p = excluded.p, t = now();
end $$;

create or replace function public.jsm_unvote(p_voter uuid, p_m int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from jsm.matches where m = p_m and closes > now()) then raise exception 'closed'; end if;
  delete from jsm.votes where m = p_m and voter = p_voter;
end $$;

create or replace function public.jsm_admin(p_code text, p_action text, p_data jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare yt constant text := '^https://((www|m)\.)?(youtube\.com|youtu\.be)/';  k int := (p_data->>'m')::int;
begin
  if not exists (select 1 from jsm.admin where code = p_code) then perform pg_sleep(1); raise exception 'code'; end if;
  if p_action = 'check' then return;
  elsif p_action = 'reset' then delete from jsm.votes where m = k;
  elsif p_action = 'video' then
    if p_data->>'url' is null then delete from jsm.videos where m = k; return; end if;
    if p_data->>'url' !~ yt then raise exception 'invalid'; end if;
    insert into jsm.videos(m, url) values (k, p_data->>'url') on conflict (m) do update set url = excluded.url;
  elsif p_action = 'clip' then
    if p_data->>'u' !~ yt then raise exception 'invalid'; end if;
    insert into jsm.clips(id, m, p, u) values (p_data->>'id', k, p_data->>'p', p_data->>'u');
  elsif p_action = 'unclip' then delete from jsm.clips where id = p_data->>'id';
  elsif p_action = 'match' then
    update jsm.matches set hs = (p_data->>'hs')::int, as_ = (p_data->>'as')::int, closes = coalesce(to_timestamp((p_data->>'closes')::float8/1000), closes) where m = k;
  else raise exception 'invalid'; end if;
end $$;

revoke all on function public.jsm_state(uuid), public.jsm_vote(uuid,text,int,text), public.jsm_unvote(uuid,int), public.jsm_admin(text,text,jsonb) from public;
grant execute on function public.jsm_state(uuid), public.jsm_vote(uuid,text,int,text), public.jsm_unvote(uuid,int), public.jsm_admin(text,text,jsonb) to anon, authenticated;

select code as "Ton code admin (garde-le pour toi)" from jsm.admin;
