import {test} from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import {bookingShareLink} from "../src/lib/booking-share.mjs";

test("unique share links use the configured canonical public origin",()=>{
  const build=slug=>bookingShareLink({slug,configuredOrigin:"https://barberbook.example",browserOrigin:"https://preview.example"});
  assert.deepEqual(build("studio-north"),{url:"https://barberbook.example/b/studio-north",local:false});
  assert.equal(build("east-end").url,"https://barberbook.example/b/east-end");
});
test("local preview must be loopback and never becomes a production link",()=>{
  assert.deepEqual(bookingShareLink({slug:"studio-north",browserOrigin:"http://127.0.0.1:3100",allowLocal:true}),{url:"http://127.0.0.1:3100/b/studio-north",local:true});
  for(const input of [
    {browserOrigin:"https://preview.example",allowLocal:true},
    {configuredOrigin:"http://127.0.0.1:3100"},
    {configuredOrigin:"https://example.com/path"},
    {configuredOrigin:"http://example.com"},
    {configuredOrigin:"https://user:password@example.com"},
    {configuredOrigin:"https://example.com/?token=secret"},
    {configuredOrigin:"https://example.com/#secret"},
    {configuredOrigin:"javascript:alert(1)"}
  ])assert.throws(()=>bookingShareLink({slug:"studio-north",...input}));
  assert.throws(()=>bookingShareLink({slug:"../admin",configuredOrigin:"https://example.com"}));
});
test("generate a printable PNG for the exact public booking URL",async()=>{
  const link=bookingShareLink({slug:"studio-north",configuredOrigin:"https://barberbook.example"});
  const png=await QRCode.toDataURL(link.url,{width:512,margin:4,errorCorrectionLevel:"M"});
  assert.ok(png.startsWith("data:image/png;base64,"));
  const buffer=Buffer.from(png.split(",")[1],"base64");
  assert.equal(buffer.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(buffer.readUInt32BE(16),512);
  assert.equal(buffer.readUInt32BE(20),512);
});
