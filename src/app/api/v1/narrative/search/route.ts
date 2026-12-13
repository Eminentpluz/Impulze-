import {NextRequest,NextResponse} from "next/server";
import {loadConfig} from "../../../../../lib/env.ts";
import {createXSearch} from "../../../../../lib/providers/x.ts";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const cfg=loadConfig();if(!cfg.xApiBearerToken)return NextResponse.json({ok:false,error:"X_API_BEARER_TOKEN is not configured"},{status:503});
 const q=(request.nextUrl.searchParams.get("q")??"").trim(),cursor=(request.nextUrl.searchParams.get("cursor")??"").trim();
 if(!q)return NextResponse.json({ok:false,error:"q is required"},{status:400});
 try{const result=await createXSearch(cfg.xApiBearerToken).searchRecent(q,20,cursor||undefined);return NextResponse.json({ok:true,source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,...result.data},{headers:{"Cache-Control":"private, max-age=30"}});}
 catch(error){return NextResponse.json({ok:false,source:"x-api",error:error instanceof Error?error.message:"X API unavailable"},{status:502});}
}
