import { createHttpClient, type HttpClient, type Result } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord, num } from "../validate.ts";
import type { PoolDataProvider, PoolSummary } from "./types.ts";

function parsePools(json: unknown): PoolSummary[] {
  if (!isRecord(json) || !Array.isArray(json.data)) throw new Error("expected { data: [] }");
  return json.data.map((p): PoolSummary => {
    if (!isRecord(p) || !isRecord(p.attributes)) throw new Error("bad pool row");
    const a=p.attributes,vol=isRecord(a.volume_usd)?a.volume_usd:{},chg=isRecord(a.price_change_percentage)?a.price_change_percentage:{};
    const rel=isRecord(p.relationships)?p.relationships:{};
    const baseId=isRecord(rel.base_token)&&isRecord(rel.base_token.data)?String(rel.base_token.data.id??""):"";
    const dexId=isRecord(rel.dex)&&isRecord(rel.dex.data)?String(rel.dex.data.id??""):"";
    return {address:String(a.address??""),name:String(a.name??""),dex:dexId||null,baseTokenAddress:baseId.startsWith("solana_")?baseId.slice(7):null,priceUsd:num(a.base_token_price_usd),liquidityUsd:num(a.reserve_in_usd),volume24hUsd:num(vol.h24),change24hPct:num(chg.h24),fdvUsd:num(a.fdv_usd),createdAt:typeof a.pool_created_at==="string"?a.pool_created_at:null};
  });
}
export interface OhlcvCandle { timestamp:number; open:number; high:number; low:number; close:number; volume:number; }
export interface GeckoTerminalExplorer {
  newPools():Promise<Result<PoolSummary[]>>;
  poolOhlcv(poolAddress:string,options?:{timeframe?:"day"|"hour"|"minute";aggregate?:1|4|12|5|15;limit?:number;beforeTimestamp?:number}):Promise<Result<OhlcvCandle[]>>;
}
export function parseOhlcv(json:unknown):OhlcvCandle[]{
  if(!isRecord(json)||!isRecord(json.data)||!isRecord(json.data.attributes)||!Array.isArray(json.data.attributes.ohlcv_list))throw new Error("expected OHLCV list");
  return json.data.attributes.ohlcv_list.map(row=>{
    if(!Array.isArray(row)||row.length<6)throw new Error("bad OHLCV candle");
    const values=row.slice(0,6).map(Number);
    if(values.some(v=>!Number.isFinite(v)))throw new Error("OHLCV candle contains invalid numbers");
    const [timestamp,open,high,low,close,volume]=values;
    return {timestamp:timestamp!,open:open!,high:high!,low:low!,close:close!,volume:volume!};
  });
}
export function createGeckoTerminal(client?:HttpClient):PoolDataProvider&GeckoTerminalExplorer{
  const http=client??createHttpClient({source:"geckoterminal",baseUrl:"https://api.geckoterminal.com/api/v2",headers:{Accept:"application/json;version=20230203"},minIntervalMs:6100,retries:0,cacheTtlMs:60_000,staleTtlMs:10*60_000,nextRevalidateSeconds:60,health:trackerFor("geckoterminal")});
  return {
    id:"geckoterminal",
    trendingPools:()=>http.get("/networks/solana/trending_pools",{validate:parsePools}),
    newPools:()=>http.get("/networks/solana/new_pools",{query:{page:1,include:"base_token,quote_token,dex"},validate:parsePools}),
    tokenPools:mint=>http.get(`/networks/solana/tokens/${assertSolanaAddress(mint)}/pools`,{validate:parsePools}),
    poolOhlcv(poolAddress,options={}){
      const pool=assertSolanaAddress(poolAddress),timeframe=options.timeframe??"day",limit=Math.min(1000,Math.max(1,Math.floor(options.limit??100)));
      const aggregate=options.aggregate??1;
      return http.get<OhlcvCandle[]>(`/networks/solana/pools/${pool}/ohlcv/${timeframe}`,{
        query:{aggregate,limit,currency:"usd",before_timestamp:options.beforeTimestamp},
        validate:parseOhlcv,
      });
    },
  };
}
