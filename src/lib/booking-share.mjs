// The URL contains only the public booking slug; never include an owner or customer token.
/**
 * @param {{slug:string, configuredOrigin?:string|null, browserOrigin?:string|null, allowLocal?:boolean}} options
 * @returns {{url:string,local:boolean}}
 */
export function bookingShareLink({slug,configuredOrigin,browserOrigin,allowLocal=false}) {
  if (!/^[a-z0-9][a-z0-9-]{2,49}$/.test(slug)) throw new Error("Invalid booking link");
  const candidate=configuredOrigin || (allowLocal ? browserOrigin : null);
  if(!candidate) throw new Error("Set the public app origin before sharing booking links.");
  const origin=new URL(candidate);
  const local=["localhost","127.0.0.1","[::1]"].includes(origin.hostname);
  if(origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash||
      (local ? !allowLocal || !["http:","https:"].includes(origin.protocol) : origin.protocol!=="https:"||!configuredOrigin))
    throw new Error("The booking link requires a valid HTTPS app origin.");
  return {url:new URL("/b/"+slug,origin.origin).href,local};
}
