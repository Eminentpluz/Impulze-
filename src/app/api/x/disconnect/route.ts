import {NextResponse} from "next/server";
import {getSession,readConnection,deleteConnection,decryptToken} from "../../../../lib/x-account.ts";
export const dynamic="force-dynamic";
export async function POST(){try{const id=await getSession();if(!id)return NextResponse.json({connected:false});const row=await readConnection(id);if(row){try{const token=decryptToken(row.access_token);await fetch("https://api.x.com/2/oauth2/revoke",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token,token_type_hint:"access_token"}),cache:"no-store"});}catch{}await deleteConnection(id);}return NextResponse.json({connected:false});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to disconnect X"},{status:503});}}
