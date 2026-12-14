import {NextRequest,NextResponse} from "next/server";
import {loadConfig} from "../../../../../lib/env.ts";
import {isSolanaAddress} from "../../../../../lib/validate.ts";
import {createGeckoTerminal} from "../../../../../lib/providers/geckoterminal.ts";
import {createSolanaRpc} from "../../../../../lib/providers/solana-rpc.ts";
import {runTokenXRay} from "../../../../../engines/risk/xray.ts";
import {loadXRayIntel} from "../../../../../engines/risk/xray-intelligence.ts";
export const dynamic="force-dynamic";
const cfg=loadConfig(),terminal=createGeckoTerminal(),rpc=createSolanaRpc({url:cfg.solanaRpcUrl,isPublicDefault:cfg.solanaRpcIsPublicDefault});
export async function GET(request:NextRequest){
 const mint=(request.nextUrl.searchParams.get("mint")??"").trim();
 if(!isSolanaAddress(mint))return NextResponse.json({ok:false,error:"A valid Solana mint address is required."},{status:400});
 const [marketResult,authorityResult,intelResult]=await Promise.allSettled([
  terminal.tokenPools(mint),
  runTokenXRay(rpc,mint),
  loadXRayIntel(mint,cfg.solanaRpcUrl),
 ]);
 const market=marketResult.status==="fulfilled"?marketResult.value:null;
 const authority=authorityResult.status==="fulfilled"?authorityResult.value:null;
 const intel=intelResult.status==="fulfilled"?intelResult.value:null;
 if(!market&&!authority?.ok)return NextResponse.json({ok:false,error:"Market and on-chain evidence providers are unavailable.",marketError:marketResult.status==="rejected"?(marketResult.reason instanceof Error?marketResult.reason.message:"GeckoTerminal unavailable"):null,authorityError:authority?.message??"Solana RPC unavailable"},{status:502});
 const pools=(market?.data??[]).map(p=>({name:p.name,poolAddress:p.address,dex:p.dex,priceUsd:p.priceUsd,liquidityUsd:p.liquidityUsd,volume24hUsd:p.volume24hUsd,change24hPct:p.change24hPct,baseTokenMint:p.baseTokenAddress}));
 const report={
  ok:true,reportType:"impulze-token-investigation",generatedAt:new Date().toISOString(),
  subject:{network:"solana-mainnet",mint},
  marketEvidence:market?{source:market.meta.source,fetchedAt:new Date(market.meta.fetchedAt).toISOString(),cached:market.meta.cached,stale:market.meta.stale,pools}: {available:false,error:marketResult.status==="rejected"?(marketResult.reason instanceof Error?marketResult.reason.message:"GeckoTerminal unavailable"):"Unavailable"},
  authorityEvidence:authority?.ok?{source:authority.meta.source,fetchedAt:new Date(authority.meta.fetchedAt).toISOString(),checks:authority.report.checks}: {available:false,error:authority?.message??"Solana RPC unavailable"},
  additionalOnChainEvidence:intel?intel:{available:false,error:intelResult.status==="rejected"?(intelResult.reason instanceof Error?intelResult.reason.message:"Additional RPC evidence unavailable"):"Unavailable"},
  evidenceLinks:{solscanMint:"https://solscan.io/token/"+mint,geckoTerminalTokenPools:"https://www.geckoterminal.com/solana/tokens/"+mint},
  scopeLimitations:["This is an on-demand snapshot, not a permanent hosted case file.","Top-holder data is limited to the largest token accounts returned by RPC.","Liquidity snapshots do not prove LP tokens are locked or burned.","Creator candidates are not verified identity attribution.","No complete sellability simulation, wallet graph, or historical transaction reconstruction is included."],
 };
 return NextResponse.json(report,{headers:{"Cache-Control":"private, no-store","Content-Disposition":'attachment; filename="impulze-investigation-'+mint+'.json"'}});
}
