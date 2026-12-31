import Link from "next/link";
import Brand from "@/components/Brand";
import {isDemo} from "@/lib/server";
export default function Home(){
 const demo=isDemo();
 return <><header className="top"><Brand/><nav><Link href={demo?"/dashboard":"/login"}>Barber sign in</Link></nav></header><main className="home shell">
 {demo&&<div className="notice">Local preview · fictional data · no payments or messages are sent.</div>}
 <section className="hero"><div className="eyebrow"><span className="dot"/> BUILT FOR BARBERS</div><h1>Less admin.<br/><em>More good cuts.</em></h1><p>Book in a few taps. Keep your chair full. Run your business without the clutter.</p><div className="row">{demo?<Link className="btn primary" href="/b/studio-north">Try a booking →</Link>:<Link className="btn primary" href="/login">Barber sign in →</Link>}<Link className="btn outline" href={demo?"/dashboard":"/login"}>Barber workspace</Link></div><div className="hero-note">Simple booking • Independent businesses • No customer account required</div></section>
 <section className="home-grid"><article className="panel"><span className="number">01</span><h2>For customers</h2><p>Choose a service, find a time, and book. No downloads or account sign-ups.</p>{demo&&<Link href="/b/studio-north">Open example booking page →</Link>}</article><article className="panel"><span className="number">02</span><h2>For barbers</h2><p>Appointments, clients, services and working hours in one clean workspace.</p><Link href={demo?"/dashboard":"/login"}>Open workspace →</Link></article><article className="panel"><span className="number">03</span><h2>For platform admins</h2><p>Manage distinct business workspaces without sharing their customer information.</p><Link href={demo?"/admin":"/login?next=admin"}>Open admin →</Link></article></section>
 </main><footer>BarberBook · An easier way to book.</footer></>;
}
