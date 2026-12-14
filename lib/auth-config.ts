// Server-side only. Use a fixed origin for all links containing account tokens.
export function authOrigin(env=process.env){
  if(!env.AUTH_URL)return null;
  try{
    const url=new URL(env.AUTH_URL);
    if(url.username||url.password||url.search||url.hash||url.pathname!=='/')return null;
    const local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
    if(local?env.VERCEL==='1'||!['http:','https:'].includes(url.protocol):url.protocol!=='https:')return null;
    if(env.VERCEL_ENV==='preview'&&url.hostname!==env.VERCEL_URL)return null;
    return url.origin;
  }catch{return null;}
}

export function googleConfigured(env=process.env){
  return Boolean(authOrigin(env)&&env.AUTH_SECRET&&env.GOOGLE_OAUTH_READY==='true'&&
    env.AUTH_GOOGLE_ID?.trim()&&env.AUTH_GOOGLE_SECRET?.trim());
}

export function localMail(env=process.env){
  const host=env.SMTP_HOST;
  return env.VERCEL!=='1'&&host&&['127.0.0.1','localhost','::1'].includes(host)?host:null;
}

export function emailTransportConfigured(env=process.env){
  return Boolean(authOrigin(env)&&env.AUTH_SECRET&&(localMail(env)||
    (!env.SMTP_HOST&&env.RESEND_API_KEY?.trim()&&env.SIGNUP_FROM?.trim()&&!/[\r\n]/.test(env.SIGNUP_FROM))));
}

// Hosted requests can arrive through an internal listener. Never trust an
// arbitrary forwarded hostname or let a preview inherit production origins.
export function trustedOrigin(request:Request,env=process.env){
  const host=request.headers.get('host');
  const origin=request.headers.get('origin');
  if(!host||!origin)return false;
  try{
    const actual=new URL(origin);
    if(actual.origin!==origin||actual.host!==host)return false;
    const configured=authOrigin(env);
    if(env.VERCEL!=='1')return origin===(configured??new URL(request.url).origin);
    if(actual.protocol!=='https:')return false;
    if(origin===configured)return true;
    const aliases=[env.VERCEL_URL,env.VERCEL_BRANCH_URL];
    if(env.VERCEL_ENV==='production')aliases.push(env.VERCEL_PROJECT_PRODUCTION_URL);
    return aliases.includes(host)||origin===new URL(request.url).origin;
  }catch{return false;}
}
