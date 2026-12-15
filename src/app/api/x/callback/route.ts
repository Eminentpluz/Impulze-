import {NextRequest,NextResponse} from "next/server";
import {cookies} from "next/headers";
import {encryptToken,getSession,oauthCookieName,readConnection,saveConnection,verifySigned,xOAuthConfig} from "../../../../lib/x-account.ts";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
  const publicOrigin=process.env.X_REDIRECT_URI?new URL(process.env.X_REDIRECT_URI).origin:request.nextUrl.origin;
  const base=new URL("/narrative-radar",publicOrigin);
  const fail=(reason:string)=>{base.searchParams.set("x_error",reason);return NextResponse.redirect(base);};
  try{
    const code=request.nextUrl.searchParams.get("code");
    const state=request.nextUrl.searchParams.get("state");
    const jar=await cookies();
    const raw=verifySigned(jar.get(oauthCookieName())?.value);
    if(request.nextUrl.searchParams.has("error"))return fail("X authorization was cancelled.");
    if(!code||!state||!raw)return fail("X authorization could not be verified. Try connecting again.");
    const saved=JSON.parse(Buffer.from(raw,"base64url").toString("utf8")) as {state:string;verifier:string};
    if(saved.state!==state||!saved.verifier)return fail("X security check failed. Try connecting again.");
    const sessionId=await getSession();
    if(!sessionId)return fail("Your browser session expired. Start Connect X from https://impulze.onrender.com and try again.");
    const cfg=xOAuthConfig();
    const form=new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:cfg.redirectUri,code_verifier:saved.verifier,client_id:cfg.clientId});
    const headers:Record<string,string>={"Content-Type":"application/x-www-form-urlencoded"};
    if(cfg.clientSecret)headers.Authorization="Basic "+Buffer.from(cfg.clientId+":"+cfg.clientSecret).toString("base64");
    const tokenRes=await fetch("https://api.x.com/2/oauth2/token",{method:"POST",headers,body:form,cache:"no-store"});
    const token=await tokenRes.json();
    if(!tokenRes.ok||typeof token.access_token!=="string")return fail("X token exchange failed. Check the X app callback and OAuth settings.");
    const meRes=await fetch("https://api.x.com/2/users/me?user.fields=profile_image_url,verified",{headers:{Authorization:"Bearer "+token.access_token},cache:"no-store"});
    const me=await meRes.json();
    if(!meRes.ok||!me.data?.id||!me.data?.username)return fail("X connected, but profile lookup failed. Try again.");
    const previous=await readConnection(sessionId);
    await saveConnection({session_id:sessionId,x_user_id:String(me.data.id),username:String(me.data.username),display_name:String(me.data.name??me.data.username),access_token:encryptToken(token.access_token),refresh_token:typeof token.refresh_token==="string"?encryptToken(token.refresh_token):previous?.refresh_token??null,expires_at:typeof token.expires_in==="number"?new Date(Date.now()+token.expires_in*1000).toISOString():null});
    base.searchParams.set("x_connected","1");
    const response=NextResponse.redirect(base);
    response.cookies.set(oauthCookieName(),"",{httpOnly:true,secure:true,sameSite:"lax",path:"/api/x",maxAge:0});
    return response;
  }catch(e){
    return fail(e instanceof Error?e.message:"Could not complete X connection.");
  }
}
