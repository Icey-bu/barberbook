import assert from "node:assert/strict";
const base=process.env.BB_TEST_URL||"http://127.0.0.1:3101";
async function post(action,data,expected=200){
 const res=await fetch(base+"/api/"+action,{method:"POST",headers:{Origin:base,"Content-Type":"application/json"},body:JSON.stringify(data)});
 const payload=await res.json();assert.equal(res.status,expected,JSON.stringify(payload));return payload.data;
}
const shop=await post("shop",{slug:"studio-north"});assert.equal(shop.name,"Studio North");const service=shop.services[0];
let slots=[];
for(let i=1;i<8;i++){const day=new Date(Date.now()+i*86400000).toISOString().slice(0,10);slots=await post("slots",{slug:shop.slug,service_id:service.id,date:day});if(slots.length)break}
assert.ok(slots.length);const args={slug:shop.slug,service_id:service.id,starts_at:slots[0].starts_at,name:"Demo API test",email:"demo@example.test",phone:""};
const booking=await post("book",args);await post("book",args,409);
const workspace=await post("workspace",{});const entry=workspace.appointments.find(a=>a.reference===booking.reference);assert.ok(entry);
await post("manage",{slug:shop.slug,op:"status",id:entry.id,status:"cancelled"});
const day=new Intl.DateTimeFormat("en-CA",{timeZone:shop.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(slots[0].starts_at));const dt=t=>day.find(x=>x.type===t).value;
assert.ok((await post("slots",{slug:shop.slug,service_id:service.id,date:dt("year")+"-"+dt("month")+"-"+dt("day")})).some(s=>s.starts_at===args.starts_at));
assert.ok((await post("admin",{})).length>=2);
assert.equal((await fetch(base+"/api/book",{method:"POST",headers:{Origin:"https://other.example","Content-Type":"application/json"},body:JSON.stringify(args)})).status,403);
for(const path of ["/","/b/studio-north","/dashboard","/admin","/login"]){assert.equal((await fetch(base+path)).status,200,path);}
console.log("HTTP integration passed: guest booking, conflict, workspace, cancellation, admin, cross-origin denial, and all five pages.");
