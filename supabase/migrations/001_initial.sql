-- BarberBook v2 clean baseline. Apply ONLY to a new/empty dedicated Supabase project.
begin;
create schema barberbook;
revoke all on schema barberbook from public, anon, authenticated;

create table barberbook.shops (
 id uuid primary key default gen_random_uuid(), slug text unique not null check(slug ~ '^[a-z0-9][a-z0-9-]{2,49}$'),
 name text not null check(length(name) between 2 and 80), description text not null default '' check(length(description)<=500),
 location text not null default '' check(length(location)<=180), timezone text not null default 'America/Toronto',
 published boolean not null default false, created_at timestamptz not null default now()
);
create table barberbook.members (
 shop_id uuid not null references barberbook.shops(id), user_id uuid not null references auth.users(id),
 primary key(shop_id,user_id)
);
create index members_user on barberbook.members(user_id);
create table barberbook.platform_admins (user_id uuid primary key references auth.users(id));
create table barberbook.services (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references barberbook.shops(id),
 name text not null check(length(name) between 2 and 60), duration_minutes integer not null check(duration_minutes between 15 and 180 and duration_minutes%15=0),
 price_cents integer not null check(price_cents between 0 and 100000), active boolean not null default true
);
create index services_shop on barberbook.services(shop_id);
create table barberbook.hours (
 shop_id uuid not null references barberbook.shops(id), weekday int not null check(weekday between 0 and 6),
 opens time not null, closes time not null, primary key(shop_id,weekday), check(closes>opens)
);
create table barberbook.appointments (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references barberbook.shops(id),
 service_id uuid not null references barberbook.services(id), service_name text not null, price_cents int not null,
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 customer_name text not null check(length(customer_name) between 2 and 80),
 email text not null check(length(email) between 3 and 254), phone text not null default '' check(length(phone)<=30),
 status text not null default 'confirmed' check(status in ('confirmed','completed','cancelled','no_show')),
 reference text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
 created_at timestamptz not null default now()
);
create index appointments_timeline on barberbook.appointments(shop_id,starts_at);
create index appointments_clients on barberbook.appointments(shop_id,email);
alter table barberbook.shops enable row level security;
alter table barberbook.members enable row level security;
alter table barberbook.platform_admins enable row level security;
alter table barberbook.services enable row level security;
alter table barberbook.hours enable row level security;
alter table barberbook.appointments enable row level security;
revoke all on all tables in schema barberbook from public,anon,authenticated;

-- All access to these non-exposed tables is through narrow, authenticated RPCs.
create function barberbook.owns(shop uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from barberbook.members m where m.shop_id=shop and m.user_id=auth.uid());
$$;
create function barberbook.admin() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from barberbook.platform_admins a where a.user_id=auth.uid());
$$;
create function barberbook.open_slots(shop uuid, svc uuid, day date) returns table(starts_at timestamptz, ends_at timestamptz)
language sql stable set search_path='' as $$
 select x.start_at, x.start_at + make_interval(mins=>s.duration_minutes)
 from barberbook.shops b
 join barberbook.services s on s.shop_id=b.id and s.id=svc and s.active
 join barberbook.hours h on h.shop_id=b.id and h.weekday=extract(dow from day)::int
 cross join lateral generate_series(day+h.opens,day+h.closes-make_interval(mins=>s.duration_minutes),interval '15 minutes') l(local_start)
 cross join lateral (select l.local_start at time zone b.timezone start_at) x
 where b.id=shop and b.published
 and day between (now() at time zone b.timezone)::date and (now() at time zone b.timezone)::date+30
 and x.start_at>=now()+interval '30 minutes'
 and not exists(select 1 from barberbook.appointments a where a.shop_id=b.id and a.status in ('confirmed','completed','no_show')
  and a.starts_at<x.start_at+make_interval(mins=>s.duration_minutes) and a.ends_at>x.start_at)
 order by x.start_at;
$$;

create function public.bb_shop(input jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('slug',b.slug,'name',b.name,'description',b.description,'location',b.location,'timezone',b.timezone,
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'duration_minutes',s.duration_minutes,'price_cents',s.price_cents) order by s.name) from barberbook.services s where s.shop_id=b.id and s.active),'[]'::jsonb))
 from barberbook.shops b where b.slug=input->>'slug' and b.published;
$$;
create function public.bb_slots(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare shop uuid; result jsonb;
 begin
  select id into shop from barberbook.shops where slug=input->>'slug' and published;
  if shop is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at),'[]'::jsonb) into result
  from barberbook.open_slots(shop,(input->>'service_id')::uuid,(input->>'date')::date) x;
  return result;
 end;
$$;
create function public.bb_book(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
 declare b barberbook.shops%rowtype; s barberbook.services%rowtype; a barberbook.appointments%rowtype;
 start_at timestamptz; end_at timestamptz; guest text; mail text; tel text;
 begin
  guest:=trim(coalesce(input->>'name','')); mail:=lower(trim(coalesce(input->>'email',''))); tel:=trim(coalesce(input->>'phone',''));
  if length(guest) not between 2 and 80 or length(mail)>254 or mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(tel)>30 then
   raise exception 'Invalid contact details' using errcode='22023'; end if;
  -- Lock the shop for every booking and schedule/service change; the check and insert are atomic.
  select * into b from barberbook.shops where slug=input->>'slug' and published for update;
  if b.id is null then raise exception 'Shop unavailable' using errcode='22023'; end if;
  select * into s from barberbook.services where id=(input->>'service_id')::uuid and shop_id=b.id and active;
  start_at:=(input->>'starts_at')::timestamptz;
  if s.id is null or start_at is null then raise exception 'Invalid service or time' using errcode='22023'; end if;
  select x.ends_at into end_at from barberbook.open_slots(b.id,s.id,(start_at at time zone b.timezone)::date) x where x.starts_at=start_at;
  if end_at is null then raise exception 'That time is no longer available' using errcode='23505'; end if;
  if (select count(*) from barberbook.appointments where shop_id=b.id and email=mail and status='confirmed' and starts_at>=now())>=3 then
   raise exception 'Contact the shop to make additional bookings' using errcode='22023'; end if;
  insert into barberbook.appointments(shop_id,service_id,service_name,price_cents,starts_at,ends_at,customer_name,email,phone)
  values(b.id,s.id,s.name,s.price_cents,start_at,end_at,guest,mail,tel) returning * into a;
  return jsonb_build_object('reference',a.reference,'service_name',a.service_name,'price_cents',a.price_cents,'starts_at',a.starts_at,'ends_at',a.ends_at,'shop_name',b.name,'timezone',b.timezone,'location',b.location);
 end;
$$;

create function public.bb_workspace(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare shop uuid; shops jsonb; result jsonb;
 begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name) order by b.name),'[]'::jsonb) into shops
  from barberbook.shops b join barberbook.members m on b.id=m.shop_id where m.user_id=auth.uid();
  if jsonb_array_length(shops)=0 then return jsonb_build_object('shops',shops); end if;
  if input->>'slug' is null then shop:=(shops->0->>'id')::uuid;
  else select b.id into shop from barberbook.shops b where b.slug=input->>'slug' and barberbook.owns(b.id); end if;
  if shop is null then raise exception 'Workspace unavailable' using errcode='42501'; end if;
  select jsonb_build_object('shops',shops,'shop',to_jsonb(b),
  'services',coalesce((select jsonb_agg(to_jsonb(s) order by s.active desc,s.name) from barberbook.services s where s.shop_id=b.id),'[]'::jsonb),
  'hours',coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday) from barberbook.hours h where h.shop_id=b.id),'[]'::jsonb),
  'appointments',coalesce((select jsonb_agg(to_jsonb(a) order by a.starts_at) from barberbook.appointments a where a.shop_id=b.id and a.starts_at>=now()-interval '30 days' and a.starts_at<=now()+interval '31 days'),'[]'::jsonb),
  'clients',coalesce((select jsonb_agg(to_jsonb(c) order by c.last_visit desc) from
     (select email,(array_agg(customer_name order by created_at desc))[1] name,(array_agg(phone order by created_at desc))[1] phone,
     count(*) filter(where status='completed') visits,max(starts_at) last_visit from barberbook.appointments where shop_id=b.id group by email order by max(starts_at) desc limit 500) c),'[]'::jsonb))
  into result from barberbook.shops b where b.id=shop; return result;
 end;
$$;
create function public.bb_manage(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
 declare b barberbook.shops%rowtype; op text:=input->>'op'; sid uuid; name_text text; a barberbook.appointments%rowtype; h jsonb;
 begin
  select * into b from barberbook.shops where slug=input->>'slug' and barberbook.owns(id) for update;
  if b.id is null then raise exception 'Workspace unavailable' using errcode='42501'; end if;
  if op='service' then
   name_text:=trim(coalesce(input->>'name',''));
   if length(name_text) not between 2 and 60 then raise exception 'Invalid service name' using errcode='22023'; end if;
   sid:=(input->>'id')::uuid;
   if sid is null then insert into barberbook.services(shop_id,name,duration_minutes,price_cents,active)
    values(b.id,name_text,(input->>'duration_minutes')::int,(input->>'price_cents')::int,coalesce((input->>'active')::boolean,true));
   else update barberbook.services set name=name_text,duration_minutes=(input->>'duration_minutes')::int,price_cents=(input->>'price_cents')::int,
    active=coalesce((input->>'active')::boolean,true) where shop_id=b.id and id=sid;
    if not found then raise exception 'Service unavailable' using errcode='42501'; end if;
   end if;
  elsif op='hours' then
   if jsonb_typeof(input->'hours') is distinct from 'array' or jsonb_array_length(input->'hours')>7 then raise exception 'Invalid hours' using errcode='22023'; end if;
   delete from barberbook.hours where shop_id=b.id;
   for h in select value from jsonb_array_elements(input->'hours') loop
    insert into barberbook.hours(shop_id,weekday,opens,closes) values(b.id,(h->>'weekday')::int,(h->>'opens')::time,(h->>'closes')::time);
   end loop;
  elsif op='profile' then
   update barberbook.shops set name=trim(coalesce(input->>'name','')),description=trim(coalesce(input->>'description','')),
   location=trim(coalesce(input->>'location','')),published=coalesce((input->>'published')::boolean,false) where id=b.id;
  elsif op='status' then
   select * into a from barberbook.appointments where id=(input->>'id')::uuid and shop_id=b.id;
   if a.id is null then raise exception 'Appointment unavailable' using errcode='42501'; end if;
   if a.status<>'confirmed' or input->>'status' not in ('cancelled','completed','no_show') or
     (input->>'status' in ('completed','no_show') and a.starts_at>now()) then raise exception 'Invalid appointment status' using errcode='22023'; end if;
   update barberbook.appointments set status=input->>'status' where id=a.id;
  else raise exception 'Invalid operation' using errcode='22023';
  end if;
  return jsonb_build_object('ok',true);
 end;
$$;

create function public.bb_admin(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
 declare owner_id uuid; shop uuid; result jsonb; operation text:=coalesce(input->>'op','list');
 begin
  if not barberbook.admin() then raise exception 'Platform administrator required' using errcode='42501'; end if;
  if operation='create' then
   select id into owner_id from auth.users where lower(email)=lower(trim(input->>'owner_email'));
   if owner_id is null then raise exception 'Owner must have a registered account' using errcode='22023'; end if;
   insert into barberbook.shops(slug,name,location) values(lower(trim(input->>'slug')),trim(input->>'name'),trim(coalesce(input->>'location',''))) returning id into shop;
   insert into barberbook.members values(shop,owner_id);
  elsif operation<>'list' then raise exception 'Invalid operation' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.name),'[]'::jsonb) into result from (
   select b.id,b.slug,b.name,b.location,b.published,(select count(*) from barberbook.appointments a where a.shop_id=b.id and a.status='confirmed') upcoming,
    (select count(*) from barberbook.members m where m.shop_id=b.id) owners from barberbook.shops b) t;
  return result;
 end;
$$;

revoke all on all functions in schema barberbook from public,anon,authenticated;
revoke all on function public.bb_shop(jsonb),public.bb_slots(jsonb),public.bb_book(jsonb),public.bb_workspace(jsonb),public.bb_manage(jsonb),public.bb_admin(jsonb) from public,anon,authenticated;
grant execute on function public.bb_shop(jsonb),public.bb_slots(jsonb),public.bb_book(jsonb) to anon,authenticated;
grant execute on function public.bb_workspace(jsonb),public.bb_manage(jsonb),public.bb_admin(jsonb) to authenticated;
commit;
