import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export function isDemo() {
  return process.env.NODE_ENV==="development" && !process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}
export async function supabase() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Database configuration missing");
  const jar=await cookies();
  return createServerClient(url,key,{cookieOptions:{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"},cookies:{
    getAll:()=>jar.getAll(),
    setAll: (values)=>{for(const {name,value,options} of values) jar.set(name,value,options)}
  }});
}
const procedures={
  shop:["bb_shop","guest"],slots:["bb_slots","guest"],book:["bb_book","guest"],
  workspace:["bb_workspace","owner"],manage:["bb_manage","owner"],admin:["bb_admin","admin"]
} as const;
export type Action=keyof typeof procedures;
export function isAction(value:string):value is Action {return Object.hasOwn(procedures,value)}
export async function call(action:Action,input:unknown) {
  const [proc,role]=procedures[action];
  if (isDemo()) return (await import("./demo")).demoCall(proc,input,role);
  const client=await supabase();
  if(role!=="guest"){const {data,error}=await client.auth.getUser();if(error||!data.user)throw Object.assign(new Error("Sign in required"),{code:"42501"});}
  const {data,error}=await client.rpc(proc,{input});
  if(error) throw Object.assign(new Error(error.message),{code:error.code});
  return data;
}
