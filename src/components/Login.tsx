"use client";
import {FormEvent,useState} from "react";
import Brand from "./Brand";
import {useRouter} from "next/navigation";
import {api,errorText} from "@/lib/client";
export default function Login({next}:{next:"/admin"|"/dashboard"}){
 const router=useRouter();
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 async function login(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{await api("login",{email,password});router.push(next);router.refresh()}catch(e){setError(errorText(e));setBusy(false)}}
 return <><header className="top"><Brand/></header><main className="shell narrow"><section className="panel"><div className="eyebrow">{next==="/admin"?"PLATFORM ADMIN":"BARBER WORKSPACE"}</div><h1>Welcome back.</h1><p className="muted">Sign in to your assigned workspace.</p>{error&&<p className="error" role="alert">{error}</p>}<form onSubmit={login}><label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="btn primary full" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form></section></main></>;
}
