import { NextRequest, NextResponse } from "next/server";
import { loadConfig } from "../../../../../../lib/env.ts";
import { createHeliusTransfers } from "../../../../../../lib/providers/helius.ts";
import { createSolanaRpc } from "../../../../../../lib/providers/solana-rpc.ts";

export const dynamic="force-dynamic";
export async function GET(request:NextRequest,{params}:{params:Promise<{address:string}>}){
  const cfg=loadConfig(),{address}=await params,query=request.nextUrl.searchParams;
  const n=Number(query.get("limit")??"50"),limit=Number.isInteger(n)?Math.min(100,Math.max(1,n)):50;
  const mint=(query.get("mint")??"").trim(),paginationToken=(query.get("paginationToken")??"").trim();
  try{
    if(cfg.heliusApiKey){
      const result=await createHeliusTransfers(cfg.heliusApiKey).getTransfersByAddress(address,{limit,...(mint?{mint}:{}),...(paginationToken?{paginationToken}:{})});
      return NextResponse.json({ok:true,mode:"indexed_transfers",source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,...result.data},{headers:{"Cache-Control":"private, max-age=10"}});
    }
    const result=await createSolanaRpc({url:cfg.solanaRpcUrl,isPublicDefault:cfg.solanaRpcIsPublicDefault}).getWalletActivity(address,Math.min(limit,10));
    return NextResponse.json({ok:true,mode:"recent_balance_changes",source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,limited:true,note:"Standard RPC fallback returns up to 10 recent signatures and owner-attributed token balance changes, not complete transfer history.",data:result.data},{headers:{"Cache-Control":"private, max-age=10"}});
  }catch(error){
    const message=error instanceof Error?error.message:"Wallet activity request failed",invalid=/invalid.*address|base58/i.test(message);
    return NextResponse.json({ok:false,source:cfg.heliusApiKey?"helius":"solana-rpc",error:message},{status:invalid?400:502});
  }
}
