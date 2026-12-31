"use client";

import Image from "next/image";
import {useState} from "react";
import {bookingShareLink} from "@/lib/booking-share.mjs";

type SharedLink={url:string;local:boolean};
export default function BookingShare({slug,name,published,configuredOrigin,allowLocal,demo}:{
  slug:string;name:string;published:boolean;configuredOrigin:string|null;allowLocal:boolean;demo:boolean;
}){
  const [open,setOpen]=useState(false);
  const [link,setLink]=useState<SharedLink>();
  const [qr,setQr]=useState("");
  const [notice,setNotice]=useState("");
  const [loading,setLoading]=useState(false);

  async function toggle(){
    if(open){setOpen(false);return}
    setOpen(true);setNotice("");setQr("");
    let next:SharedLink;
    try{
      next=bookingShareLink({slug,configuredOrigin:demo?null:configuredOrigin,browserOrigin:window.location.origin,allowLocal});
      setLink(next);
    }catch(e){
      setLink(undefined);setNotice(e instanceof Error?e.message:"Booking link could not be generated.");return
    }
    setLoading(true);
    try{
      const QRCode=await import("qrcode");
      const png=await QRCode.toDataURL(next.url,{width:512,margin:4,errorCorrectionLevel:"M"});
      setQr(png);
    }catch{setNotice("The QR code could not be generated. You can still copy the booking link.")}
    finally{setLoading(false)}
  }

  async function copy(){
    if(!link)return;
    try{await navigator.clipboard.writeText(link.url);setNotice("Booking link copied.")}
    catch{setNotice("Select the full booking link below and copy it manually.")}
  }

  return <div className="booking-share">
    <button type="button" className="mini" aria-expanded={open} onClick={toggle} disabled={loading}>{open?"Hide booking link / QR":"Booking link / QR"}</button>
    {open&&<section className="subform booking-share-panel" aria-label={name+" booking link"}>
      {!published&&<p className="notice">Draft booking page. This link will accept bookings only after the barber publishes the business.</p>}
      {link?.local&&<p className="notice">Local test link only. A customer’s phone cannot open localhost. Use your deployed HTTPS address for real clients.</p>}
      {link&&<>
        <label>Public booking link<input value={link.url} readOnly onFocus={e=>e.currentTarget.select()}/></label>
        <div className="row"><button type="button" className="mini" onClick={copy}>Copy link</button>
          {qr&&<a className="mini" href={qr} download={slug+"-booking-qr.png"}>Download QR (PNG)</a>}
        </div>
        {loading&&<p className="muted small" role="status">Generating QR code…</p>}
        {qr&&<Image className="booking-share-qr" src={qr} width={192} height={192} alt={"Booking QR code for "+name} unoptimized/>}
      </>}
      {notice&&<p className="muted small" role="status">{notice}</p>}
    </section>}
  </div>
}
