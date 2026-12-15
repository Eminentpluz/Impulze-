import {NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {getOrCreateSession,oauthCookieName,createPkce,signedValue,xOAuthConfig,xScopes} from "../../../../lib/x-account.ts";
export const dynamic="force-dynamic";
export async function GET(){
  try{
    const sessionId=await getOrCreateSession();
    const {clientId,redirectUri}=xOAuthConfig();
    const state=randomBytes(32).toString("base64url");
    const pkce=createPkce();
    const payload=Buffer.from(JSON.stringify({state,verifier:pkce.verifier,sessionId})).toString("base64url");
    const url=new URL("https://x.com/i/oauth2/authorize");
    url.searchParams.set("response_type","code");
    url.searchParams.set("client_id",clientId);
    url.searchParams.set("redirect_uri",redirectUri);
    url.searchParams.set("scope",xScopes());
    url.searchParams.set("state",state);
    url.searchParams.set("code_challenge",pkce.challenge);
    url.searchParams.set("code_challenge_method","S256");
    const response=NextResponse.redirect(url);
    const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/",maxAge:60*60*24*30};
    response.cookies.set("impulze_x_session",signedValue(sessionId),cookieOptions);
    response.cookies.set(oauthCookieName(),signedValue(payload),{httpOnly:true,secure:true,sameSite:"lax",path:"/api/x",maxAge:600});
    return response;
  }catch(e){
    return NextResponse.json({error:e instanceof Error?e.message:"X connection is not configured"},{status:503});
  }
}
