import {NextResponse} from "next/server";
import {getSession,readConnection} from "../../../../lib/x-account.ts";
export const dynamic="force-dynamic";
export async function GET(){try{const id=await getSession();if(!id)return NextResponse.json({connected:false});const row=await readConnection(id);return NextResponse.json(row?{connected:true,username:row.username,displayName:row.display_name}:{connected:false},{headers:{"Cache-Control":"no-store"}});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to read X connection"},{status:503});}}
