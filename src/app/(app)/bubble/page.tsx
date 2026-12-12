import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import type { MarketInput } from "../../../bubble/types.ts";
import { Shell, Provenance } from "../../../components/ui.tsx";
import BubbleUniverse from "./BubbleUniverse.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
export default async function BubblePage(){
 let markets:MarketInput[]=[];let fetchedAt:number|null=null;let stale=false;let error:string|null=null;
 try{const r=await terminal.trendingPools();fetchedAt=r.meta.fetchedAt;stale=r.meta.stale;markets=r.data.map(p=>({mint:p.baseTokenAddress,symbol:p.name.split("/")[0]?.trim().slice(0,12)||"POOL",name:p.name,dex:p.dex,poolAddress:p.address,priceUsd:p.priceUsd,liquidityUsd:p.liquidityUsd,volume24hUsd:p.volume24hUsd,change24hPct:p.change24hPct,capturedAt:new Date(r.meta.fetchedAt).toISOString(),source:r.meta.source}));}
 catch(e){error=e instanceof Error?e.message:"GeckoTerminal request failed.";}
 return <Shell title="Bubble Universe" sub="Explore observed Solana liquidity and trading activity. Intelligence beyond the charts."><BubbleUniverse markets={markets} fetchedAt={fetchedAt} stale={stale} error={error}/>{fetchedAt!==null&&<Provenance meta={{source:"geckoterminal",fetchedAt,cached:false,stale,latencyMs:0}}/>}</Shell>;
}