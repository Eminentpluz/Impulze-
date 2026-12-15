import "server-only";
import {createCipheriv,createDecipheriv,createHmac,randomBytes,timingSafeEqual,createHash} from "node:crypto";
import {cookies} from "next/headers";

const SESSION_COOKIE="impulze_x_session";
const OAUTH_COOKIE="impulze_x_oauth";
const scopes=["tweet.read","users.read","offline.access"];
function required(name:string){const v=process.env[name]?.trim();if(!v)throw new Error(name+" is not configured");return v;}
function sessionSecret(){const value=required("X_SESSION_SECRET");if(value.length<32)throw new Error("X_SESSION_SECRET must contain at least 32 characters");return value;}
function encryptionKey(){const raw=required("X_TOKEN_ENCRYPTION_KEY");if(!/^[a-f0-9]{64}$/i.test(raw))throw new Error("X_TOKEN_ENCRYPTION_KEY must be 64 hexadecimal characters");return Buffer.from(raw,"hex");}
function sign(value:string){return createHmac("sha256",sessionSecret()).update(value).digest("base64url");}
function safeEqual(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function signedValue(value:string){return value+"."+sign(value);}
export function verifySigned(value:string|undefined){if(!value)return null;const i=value.lastIndexOf(".");if(i<1)return null;const raw=value.slice(0,i),sig=value.slice(i+1);return safeEqual(sig,sign(raw))?raw:null;}
export function encryptToken(value:string){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",encryptionKey(),iv);const body=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);return [iv.toString("base64url"),cipher.getAuthTag().toString("base64url"),body.toString("base64url")].join(".");}
export function decryptToken(value:string){const [iv,tag,body]=value.split(".");if(!iv||!tag||!body)throw new Error("Stored X credential is malformed");const decipher=createDecipheriv("aes-256-gcm",encryptionKey(),Buffer.from(iv,"base64url"));decipher.setAuthTag(Buffer.from(tag,"base64url"));return Buffer.concat([decipher.update(Buffer.from(body,"base64url")),decipher.final()]).toString("utf8");}
export async function getOrCreateSession(){const jar=await cookies(),existing=verifySigned(jar.get(SESSION_COOKIE)?.value);if(existing&&/^[0-9a-f-]{36}$/i.test(existing))return existing;const id=cryptoRandomId();jar.set(SESSION_COOKIE,signedValue(id),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*24*30});return id;}
function cryptoRandomId(){return randomBytes(16).toString("hex").replace(/^(........)(....)(....)(....)(............)$/,"$1-$2-4$3-a$4-$5");}
export async function getSession(){const jar=await cookies();const id=verifySigned(jar.get(SESSION_COOKIE)?.value);return id&&/^[0-9a-f-]{36}$/i.test(id)?id:null;}
export function oauthCookieName(){return OAUTH_COOKIE;}
export function xScopes(){return scopes.join(" ");}
export function createPkce(){const verifier=randomBytes(32).toString("base64url");return {verifier,challenge:createHash("sha256").update(verifier).digest("base64url")};}
function supabase(){return {url:required("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/,""),key:required("SUPABASE_SERVICE_ROLE_KEY")};}
async function db(path:string,init:RequestInit={}){const {url,key}=supabase();const res=await fetch(url+"/rest/v1/"+path,{...init,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation",...(init.headers??{})},cache:"no-store"});if(!res.ok)throw new Error("Secure X connection storage failed ("+res.status+")");return res.status===204?null:res.json();}
export interface XConnection {session_id:string;x_user_id:string;username:string;display_name:string;access_token:string;refresh_token:string|null;expires_at:string|null;}
export async function readConnection(sessionId:string){const rows=await db("x_user_connections?session_id=eq."+encodeURIComponent(sessionId)+"&select=*");return Array.isArray(rows)?(rows[0] as XConnection|undefined)??null:null;}
export async function saveConnection(row:XConnection){await db("x_user_connections?on_conflict=session_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(row)});}
export async function deleteConnection(sessionId:string){await db("x_user_connections?session_id=eq."+encodeURIComponent(sessionId),{method:"DELETE",headers:{Prefer:"return=minimal"}});}
export async function freshAccessToken(row:XConnection){if(!row.expires_at||Date.parse(row.expires_at)>Date.now()+60_000)return decryptToken(row.access_token);if(!row.refresh_token)throw new Error("X authorization expired. Reconnect your account.");const form=new URLSearchParams({grant_type:"refresh_token",refresh_token:decryptToken(row.refresh_token),client_id:required("X_CLIENT_ID")});const secret=process.env.X_CLIENT_SECRET?.trim();const headers:Record<string,string>={"Content-Type":"application/x-www-form-urlencoded"};if(secret)headers.Authorization="Basic "+Buffer.from(required("X_CLIENT_ID")+":"+secret).toString("base64");const res=await fetch("https://api.x.com/2/oauth2/token",{method:"POST",headers,body:form,cache:"no-store"});const token=await res.json();if(!res.ok||typeof token.access_token!=="string")throw new Error("X token refresh failed. Reconnect your account.");const updated={...row,access_token:encryptToken(token.access_token),refresh_token:typeof token.refresh_token==="string"?encryptToken(token.refresh_token):row.refresh_token,expires_at:typeof token.expires_in==="number"?new Date(Date.now()+token.expires_in*1000).toISOString():null};await saveConnection(updated);return token.access_token as string;}
export function xOAuthConfig(){return {clientId:required("X_CLIENT_ID"),redirectUri:required("X_REDIRECT_URI"),clientSecret:process.env.X_CLIENT_SECRET?.trim()||null};}
