-- Fictional local development records only. Never apply to hosted Supabase.
insert into auth.users(id,email) values
('11111111-1111-4111-8111-111111111111','owner@example.test'),
('22222222-2222-4222-8222-222222222222','admin@example.test'),
('33333333-3333-4333-8333-333333333333','other@example.test');
insert into barberbook.platform_admins values('22222222-2222-4222-8222-222222222222');
insert into barberbook.shops(id,slug,name,description,location,published) values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','studio-north','Studio North','Clean fades, classic cuts and good conversation. Book your next visit in a few taps.','Ottawa, Ontario',true),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','east-end','East End Barbers','Your neighbourhood barber.','Ottawa, Ontario',true);
insert into barberbook.members values
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','11111111-1111-4111-8111-111111111111'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','33333333-3333-4333-8333-333333333333');
insert into barberbook.services(id,shop_id,name,duration_minutes,price_cents) values
('a0000000-0000-4000-8000-000000000001','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Signature cut',30,3500),
('a0000000-0000-4000-8000-000000000002','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Cut & beard',45,5000),
('a0000000-0000-4000-8000-000000000003','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Beard trim',15,2000),
('b0000000-0000-4000-8000-000000000001','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Classic cut',30,3000);
insert into barberbook.hours select b.id,d,'09:00'::time,'17:00'::time from barberbook.shops b cross join generate_series(1,6) d;
