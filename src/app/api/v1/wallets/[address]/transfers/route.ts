import { NextRequest, NextResponse } from "next/server";
import { loadConfig } from "../../../../../../lib/env.ts";
import { createHeliusTransfers } from "../../../../../../lib/providers/helius.ts";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  const cfg=loadConfig();
  if(!cfg.heliusApiKey) return NextResponse.json({ok:false,error:"HELIUS_API_KEY is not configured"},{status:503});
  const {address}=await params, query=request.nextUrl.searchParams;
  const n=Number(query.get("limit")??"50"), limit=Number.isInteger(n)?Math.min(100,Math.max(1,n)):50;
  const mint=(query.get("mint")??"").trim(), paginationToken=(query.get("paginationToken")??"").trim();
  try{
    const result=await createHeliusTransfers(cfg.heliusApiKey).getTransfersByAddress(address,{limit,...(mint?{mint}:{}),...(paginationToken?{paginationToken}:{})});
    return NextResponse.json({ok:true,source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,...result.data},{headers:{"Cache-Control":"private, max-age=10"}});
  }catch(error){
    const message=error instanceof Error?error.message:"Helius request failed";
    const invalid=/invalid.*address|base58/i.test(message);
    return NextResponse.json({ok:false,source:"helius",error:message},{status:invalid?400:502});
  }
}
