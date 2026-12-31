import {test,before,after} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
let db, day, firstBooking;
const owner="11111111-1111-4111-8111-111111111111",admin="22222222-2222-4222-8222-222222222222",other="33333333-3333-4333-8333-333333333333";
const service="a0000000-0000-4000-8000-000000000001",otherService="b0000000-0000-4000-8000-000000000001";
before(async()=>{
 db=await PGlite.create();
 await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text unique); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;");
 await db.exec(await readFile("supabase/migrations/001_initial.sql","utf8"));await db.exec(await readFile("supabase/demo_seed.sql","utf8"));
 day=(await db.query("select ((now() at time zone 'America/Toronto')::date+1+case when extract(dow from (now() at time zone 'America/Toronto')::date+1)=0 then 1 else 0 end)::text as date_value")).rows[0].date_value;
});
after(async()=>{await db.close()});
async function call(name,input={},user=null){
 return db.transaction(async tx=>{
  await tx.exec(user?"set local role authenticated":"set local role anon");
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user||""]);
  return (await tx.query(`select public.${name}($1::jsonb) result`,[JSON.stringify(input)])).rows[0].result;
 });
}
const details={slug:"studio-north",service_id:service,name:"Fictional Guest",email:"sample@example.test",phone:""};
test("public shop exposes services but no private members",async()=>{const s=await call("bb_shop",{slug:"studio-north"});assert.equal(s.services.length,3);assert.equal(s.members,undefined);assert.equal(await call("bb_shop",{slug:"not-a-shop"}),null)});
test("guest gets correct slots and books without an account",async()=>{
 const slots=await call("bb_slots",{slug:"studio-north",service_id:service,date:day});assert.ok(slots.length>5);
 firstBooking=await call("bb_book",{...details,starts_at:slots[0].starts_at});assert.match(firstBooking.reference,/^[A-F0-9]{12}$/);assert.equal(firstBooking.price_cents,3500);assert.equal(firstBooking.email,undefined);
 const later=await call("bb_slots",{slug:"studio-north",service_id:service,date:day});assert.ok(!later.some(x=>x.starts_at===slots[0].starts_at||x.starts_at===slots[1].starts_at));
});
test("overlaps, forged service and past date rejected",async()=>{
 await assert.rejects(call("bb_book",{...details,starts_at:firstBooking.starts_at,email:"other@example.test"}),/no longer available/);
 await assert.rejects(call("bb_book",{...details,service_id:otherService,starts_at:firstBooking.starts_at}),/Invalid service/);
 assert.deepEqual(await call("bb_slots",{slug:"studio-north",service_id:service,date:"2000-01-01"}),[]);
});
test("owner sees only their shop and records; admin sees counts not contacts",async()=>{
 const a=await call("bb_workspace",{},owner);assert.equal(a.shop.slug,"studio-north");assert.equal(a.appointments[0].email,"sample@example.test");
 const b=await call("bb_workspace",{},other);assert.equal(b.shop.slug,"east-end");assert.equal(b.appointments.length,0);
 await assert.rejects(call("bb_workspace",{slug:"studio-north"},other),/Workspace unavailable/);
 await assert.rejects(call("bb_workspace",{}),/permission denied/);
 await assert.rejects(call("bb_admin",{},owner),/administrator required/);
 const shops=await call("bb_admin",{},admin);assert.equal(shops.length,2);assert.equal(shops[0].email,undefined);
});
test("owner can change services, hours and profile, but cannot change other business",async()=>{
 await assert.rejects(call("bb_manage",{op:"service",slug:"studio-north",id:otherService,name:"Wrong",duration_minutes:30,price_cents:1234},owner),/Service unavailable/);
 await assert.rejects(call("bb_manage",{op:"profile",slug:"east-end",name:"Wrong"},owner),/Workspace unavailable/);
 await call("bb_manage",{op:"service",slug:"studio-north",name:"New test service",duration_minutes:15,price_cents:1500,active:true},owner);
 assert.equal((await call("bb_shop",{slug:"studio-north"})).services.length,4);
});
test("cancellation releases time, owner cannot alter other shop",async()=>{
 const a=await call("bb_workspace",{},owner);
 await assert.rejects(call("bb_manage",{slug:"east-end",op:"status",id:a.appointments[0].id,status:"cancelled"},owner),/Workspace unavailable/);
 await call("bb_manage",{slug:"studio-north",op:"status",id:a.appointments[0].id,status:"cancelled"},owner);
 assert.ok((await call("bb_slots",{slug:"studio-north",service_id:service,date:day})).some(x=>x.starts_at===firstBooking.starts_at));
});
test("admin can create isolated unpublished business assigned to existing account",async()=>{
 const shops=await call("bb_admin",{op:"create",slug:"test-fresh",name:"Fresh studio",location:"Ottawa",owner_email:"other@example.test"},admin);
 assert.equal(shops.find(s=>s.slug==="test-fresh").published,false);
 assert.equal(await call("bb_shop",{slug:"test-fresh"}),null);
 const a=await call("bb_workspace",{slug:"test-fresh"},other);assert.equal(a.shop.name,"Fresh studio");assert.equal(a.services.length,0);
});
test("RLS and private schema block direct access",async()=>{
 await assert.rejects(db.transaction(async tx=>{await tx.exec("set local role authenticated");await tx.query("select * from barberbook.appointments")}),/permission denied/);
 const r=await db.query("select count(*)::int n from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='barberbook' and c.relkind='r' and not c.relrowsecurity");
 assert.equal(r.rows[0].n,0);
});
