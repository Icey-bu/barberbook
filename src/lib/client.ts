export type Service={id:string;name:string;duration_minutes:number;price_cents:number;active?:boolean};
export type Shop={id?:string;slug:string;name:string;description:string;location:string;timezone:string;published?:boolean;services?:Service[]};
export type Slot={starts_at:string;ends_at:string};
export type Appointment={id:string;service_name:string;price_cents:number;starts_at:string;ends_at:string;customer_name:string;email:string;phone:string;status:string;reference:string};
export type Hour={weekday:number;opens:string;closes:string};
export type Client={email:string;name:string;phone:string;visits:number;last_visit:string};
export type Workspace={shops:Pick<Shop,"slug"|"name"|"id">[];shop?:Shop;services:Service[];hours:Hour[];appointments:Appointment[];clients:Client[]};
export type Confirmation={reference:string;service_name:string;price_cents:number;starts_at:string;ends_at:string;shop_name:string;timezone:string;location:string};
export async function api<T>(action:string,input:object={}):Promise<T>{
 const response=await fetch("/api/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),cache:"no-store"});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||"Request failed");
 return (Object.hasOwn(result,"data")?result.data:result) as T;
}
export const money=(cents:number)=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD"}).format(cents/100);
export function dayKey(tz:string,date=new Date()) {const parts=new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);const value=(type:string)=>parts.find(x=>x.type===type)?.value;return value("year")+"-"+value("month")+"-"+value("day");}
export const timeText=(date:string,tz:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:tz,hour:"numeric",minute:"2-digit"}).format(new Date(date));
export const dateText=(date:string,tz:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:tz,weekday:"short",month:"short",day:"numeric"}).format(new Date(date));
export const errorText=(e:unknown)=>e instanceof Error?e.message:"Something went wrong";
