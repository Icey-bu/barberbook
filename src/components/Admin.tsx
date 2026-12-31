"use client";
import {useEffect,useState,FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import Brand from "./Brand";
import BookingShare from "./BookingShare";
import {api,errorText} from "@/lib/client";
type Business={id:string;slug:string;name:string;location:string;published:boolean;upcoming:number;owners:number};
export default function Admin({demo,configuredOrigin,allowLocal}:{demo:boolean;configuredOrigin:string|null;allowLocal:boolean}){
 const router=useRouter();
 const [shops,setShops]=useState<Business[]>();const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [show,setShow]=useState(false);
 const [form,setForm]=useState({name:"",slug:"",location:"",owner_email:""});
 useEffect(()=>{api<Business[]>("admin").then(setShops).catch(e=>setError(errorText(e)))},[]);
 async function create(e:FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError("");
 try{setShops(await api<Business[]>("admin",{op:"create",...form}));setShow(false);setForm({name:"",slug:"",location:"",owner_email:""})}catch(e){setError(errorText(e))}finally{setBusy(false)}}
 return <><header className="top"><Brand/><nav>{demo?<Link href="/dashboard">Barber preview</Link>:<button className="link-btn" onClick={async()=>{await api("logout");router.push("/login");router.refresh()}}>Sign out</button>}</nav></header><main className="shell dashboard">{demo&&<div className="notice">Local demo · platform administrator · try owner@example.test or other@example.test.</div>}<div className="section-heading"><div><div className="eyebrow">PLATFORM ADMINISTRATION</div><h1>Businesses</h1><p className="muted">Each business owns its independent workspace and client records.</p></div>{shops&&<button className="btn primary" onClick={()=>setShow(!show)}>+ New business</button>}</div>
 {error&&<div className="error" role="alert">{error} {!demo&&<Link href="/login?next=admin">Sign in</Link>}</div>}
 {show&&<form className="panel" onSubmit={create}><h2>Create business</h2><p>Assign the owner to an existing authenticated account. The booking page starts unpublished.</p><label>Business name<input required minLength={2} maxLength={80} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Booking page slug<input required pattern="[a-z0-9][a-z0-9-]{2,49}" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})} placeholder="example-barber"/></label><label>Location<input maxLength={180} value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></label><label>Owner account email<input required type="email" maxLength={254} value={form.owner_email} onChange={e=>setForm({...form,owner_email:e.target.value})}/></label><button className="btn primary" disabled={busy}>{busy?"Creating…":"Create workspace"}</button></form>}
 {shops&&<section className="panel"><h2>{shops.length} businesses</h2>{shops.map(s=><article key={s.id}><div className="list-row"><div className="grow"><strong>{s.name}</strong><small className="block">/b/{s.slug} · {s.location}</small></div><span className={"badge "+(s.published?"confirmed":"")}>{s.published?"Published":"Draft"}</span><div className="muted small">{s.owners} owner(s) · {s.upcoming} confirmed</div>{s.published&&<Link className="mini" href={"/b/"+s.slug}>View</Link>}</div><BookingShare slug={s.slug} name={s.name} published={s.published} configuredOrigin={configuredOrigin} allowLocal={allowLocal} demo={demo}/></article>)}</section>}{!shops&&!error&&<p>Loading businesses…</p>}</main></>;
}
