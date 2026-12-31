"use client";
import {useEffect,useState,FormEvent} from "react";
import Link from "next/link";
import Brand from "./Brand";
import {api,money,dayKey,timeText,dateText,errorText,Shop,Service,Slot,Confirmation} from "@/lib/client";

export default function Booking({slug}:{slug:string}){
 const [shop,setShop]=useState<Shop|null>();const [service,setService]=useState<Service>();
 const [step,setStep]=useState(1);const [date,setDate]=useState("");const [slots,setSlots]=useState<Slot[]>([]);
 const [slot,setSlot]=useState<Slot>();const [loading,setLoading]=useState(false);const [error,setError]=useState("");
 const [confirmation,setConfirmation]=useState<Confirmation>();const [contact,setContact]=useState({name:"",email:"",phone:""});
 const [refresh,setRefresh]=useState(0);const [now]=useState(()=>Date.now());
 useEffect(()=>{let active=true;api<Shop|null>("shop",{slug}).then(s=>{if(active){setShop(s);if(s)setDate(dayKey(s.timezone))}}).catch(e=>{if(active)setError(errorText(e))});return()=>{active=false}},[slug]);
 useEffect(()=>{if(!service||!date||step!==2)return;let active=true;
 api<Slot[]>("slots",{slug,service_id:service.id,date}).then(s=>{if(active){setSlots(s);setLoading(false)}}).catch(e=>{if(active){setError(errorText(e));setLoading(false)}});return()=>{active=false}},[slug,service,date,step,refresh]);
 function chooseService(s:Service){setService(s);setSlot(undefined);setSlots([]);setLoading(true);setError("");setStep(2)}
 function chooseDate(d:string){if(!d||d===date)return;setDate(d);setSlots([]);setSlot(undefined);setLoading(true);setError("")}
 async function book(e:FormEvent){e.preventDefault();if(!service||!slot||loading)return;setLoading(true);setError("");
  try{const result=await api<Confirmation>("book",{slug,service_id:service.id,starts_at:slot.starts_at,...contact});setConfirmation(result);setStep(4)}
  catch(e){setError(errorText(e));setSlot(undefined);setSlots([]);setStep(2);setRefresh(x=>x+1)}
  finally{setLoading(false)}
 }
 if(shop===undefined)return <main className="shell narrow"><Brand/><div className="panel">{error?<p role="alert">{error}</p>:<p>Loading booking page…</p>}</div></main>;
 if(!shop)return <main className="shell narrow"><Brand/><div className="panel"><h1>Booking page unavailable</h1><p>This shop may not be accepting appointments yet.</p><Link href="/">Return home</Link></div></main>;
 const max=new Date(now+30*86400000);
 return <><header className="top"><Brand/><span className="badge">BOOK A VISIT</span></header><main className="shell narrow booking">
 <section className="shop-intro"><div className="avatar">✂</div><div><div className="eyebrow">YOUR NEXT FRESH CUT</div><h1>{shop.name}</h1><p>{shop.location}</p></div></section><p className="muted intro-copy">{shop.description}</p>
 {step<4&&<ol className="steps">{["Service","Time","Details"].map((x,i)=><li key={x} className={step===i+1?"current":step>i+1?"done":""}><span>{step>i+1?"✓":i+1}</span>{x}</li>)}</ol>}
 {error&&<p className="error" role="alert">{error}</p>}
 {step===1&&<section className="panel"><h2>Choose your service</h2><p className="muted">What are we doing today?</p><div className="service-list">{shop.services?.map(s=><button className="service" key={s.id} onClick={()=>chooseService(s)}><div><strong>{s.name}</strong><small>{s.duration_minutes} min</small></div><div><strong>{money(s.price_cents)}</strong><span> →</span></div></button>)}{!shop.services?.length&&<p>No services available yet.</p>}</div></section>}
 {step===2&&service&&<section className="panel"><button className="back" onClick={()=>{setStep(1);setError("")}}>← Change service</button><h2>Pick your time</h2><p className="muted">{service.name} · {service.duration_minutes} min · {money(service.price_cents)}</p><label>Appointment date<input type="date" value={date} min={dayKey(shop.timezone)} max={dayKey(shop.timezone,max)} onChange={e=>chooseDate(e.target.value)}/></label><div className="slot-header"><strong>Available times</strong><small>{shop.timezone.replaceAll("_"," ")}</small></div>
 {loading?<p className="muted">Checking availability…</p>:slots.length?<div className="slot-grid">{slots.map(s=><button key={s.starts_at} className={slot?.starts_at===s.starts_at?"slot selected":"slot"} onClick={()=>setSlot(s)}>{timeText(s.starts_at,shop.timezone)}</button>)}</div>:<p className="muted">No times available. Try a different day.</p>}
 <button className="btn primary full" disabled={!slot||loading} onClick={()=>{setError("");setStep(3)}}>Continue →</button></section>}
 {step===3&&service&&slot&&<section className="panel"><button className="back" onClick={()=>{setStep(2);setLoading(true)}}>← Change time</button><h2>Almost done</h2><div className="summary"><strong>{service.name}</strong><span>{dateText(slot.starts_at,shop.timezone)} · {timeText(slot.starts_at,shop.timezone)}</span><strong>{money(service.price_cents)}</strong><small>Pay at the appointment. No deposit for this preview.</small></div><form onSubmit={book}><label>Your name<input required autoComplete="name" maxLength={80} minLength={2} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})} placeholder="Full name"/></label><label>Email<input required type="email" autoComplete="email" maxLength={254} value={contact.email} onChange={e=>setContact({...contact,email:e.target.value})} placeholder="you@example.com"/></label><label>Phone (optional)<input type="tel" autoComplete="tel" maxLength={30} value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})} placeholder="Phone number"/></label><p className="muted small">Your details are shared only with this shop for your appointment.</p><button className="btn primary full" disabled={loading}>{loading?"Booking…":"Confirm booking"}</button></form></section>}
 {step===4&&confirmation&&<section className="panel confirmation"><div className="success-mark">✓</div><h2>You’re booked!</h2><p>See you at {confirmation.shop_name}.</p><div className="summary"><strong>{confirmation.service_name}</strong><span>{dateText(confirmation.starts_at,confirmation.timezone)} · {timeText(confirmation.starts_at,confirmation.timezone)}</span><strong>{money(confirmation.price_cents)}</strong><span>{confirmation.location}</span><div className="reference">Reference: {confirmation.reference}</div></div><p className="muted small">Save this reference. Email reminders and online payments are not enabled yet.</p><button className="btn outline full" onClick={()=>{setStep(1);setService(undefined);setSlot(undefined);setConfirmation(undefined);setContact({name:"",email:"",phone:""})}}>Book another visit</button></section>}
 <p className="powered">Powered by BarberBook</p></main></>;
}
