import { NextRequest, NextResponse } from "next/server";
import { call,isAction,isDemo,supabase } from "@/lib/server";
const json=(value:unknown,options?:{status?:number})=>NextResponse.json(value,{...options,headers:{"Cache-Control":"no-store, private","Pragma":"no-cache"}});
const safeMessages=new Set(["Invalid contact details","Shop unavailable","Invalid service or time","That time is no longer available","Contact the shop to make additional bookings","Sign in required","Workspace unavailable","Invalid service name","Service unavailable","Invalid hours","Appointment unavailable","Invalid appointment status","Invalid operation","Platform administrator required","Owner must have a registered account"]);
export async function POST(req:NextRequest,{params}:{params:Promise<{action:string}>}){
  const {action}=await params;
  const origin=req.headers.get("origin");
  const configured=process.env.BARBERBOOK_APP_ORIGIN;
  const host=req.headers.get("host")||"";
  const loopback=/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host);
  const allowed=configured||(process.env.NODE_ENV==="development"&&loopback?"http://"+host:null);
  if(!allowed||origin!==allowed) return json({error:"Request origin not allowed"},{status:403});
  if(Number(req.headers.get("content-length")||0)>16000) return json({error:"Request too large"},{status:413});
  try{
    const raw=await req.text();
    if(raw.length>16000) return json({error:"Request too large"},{status:413});
    const input=JSON.parse(raw||"{}");
    if(!input||typeof input!=="object"||Array.isArray(input)) return json({error:"Invalid request"},{status:400});
    if(action==="login" || action==="logout"){
      if(isDemo()) return json({error:"Local demo does not require sign-in"},{status:400});
      const client=await supabase();
      if(action==="logout"){await client.auth.signOut();return json({ok:true})}
      if(typeof input.email!=="string"||typeof input.password!=="string"||input.email.length>254||input.password.length>128) return json({error:"Invalid credentials"},{status:400});
      const {error}=await client.auth.signInWithPassword({email:input.email,password:input.password});
      return error?json({error:"Sign-in unsuccessful. Check your email and password."},{status:401}):json({ok:true});
    }
    if(!isAction(action)) return json({error:"Not found"},{status:404});
    const data=await call(action,input);
    return json({data});
  }catch(e){
    const error=e as {message?:string;code?:string};
    const status=error.code==="42501"?403:error.code==="23505"?409:error.code==="22023"||error.code?.startsWith("22")||error.code?.startsWith("23")||e instanceof SyntaxError?400:500;
    return json({error:safeMessages.has(error.message||"")?error.message:status===403?"Access denied or sign-in required":status===409?"That entry already exists or is no longer available":status===400?"Check the information and try again":"Something went wrong. Please try again."},{status});
  }
}
