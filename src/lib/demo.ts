import { PGlite } from "@electric-sql/pglite";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";

export const OWNER = "11111111-1111-4111-8111-111111111111";
export const ADMIN = "22222222-2222-4222-8222-222222222222";
export const OTHER = "33333333-3333-4333-8333-333333333333";
const globalDemo = globalThis as typeof globalThis & { barberbookDemo?: Promise<PGlite> };

export async function demoDb() {
  if (process.env.NODE_ENV !== "development") throw new Error("Demo is development only");
  return globalDemo.barberbookDemo ??= (async () => {
    const dir = path.join(process.cwd(), ".barberbook-demo");
    await mkdir(dir, {recursive:true});
    const db = await PGlite.create(dir);
    const found = await db.query<{exists:boolean}>("select exists(select 1 from pg_namespace where nspname='barberbook') as exists");
    if (!found.rows[0].exists) {
      await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text unique); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;");
      await db.exec(await readFile(path.join(process.cwd(),"supabase/migrations/001_initial.sql"),"utf8"));
      await db.exec(await readFile(path.join(process.cwd(),"supabase/demo_seed.sql"),"utf8"));
    }
    return db;
  })();
}

export async function demoCall(proc: string, input: unknown, role: "guest"|"owner"|"admin") {
  const db=await demoDb();
  return db.transaction(async tx=>{
    await tx.exec(role==="guest"?"set local role anon":"set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[role==="owner"?OWNER:role==="admin"?ADMIN:""]);
    const {rows}=await tx.query<{result:unknown}>(`select public.${proc}($1::jsonb) as result`,[JSON.stringify(input)]);
    return rows[0]?.result;
  });
}
