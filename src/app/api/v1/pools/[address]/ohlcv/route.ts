import { NextRequest,NextResponse } from "next/server";
import { createGeckoTerminal } from "../../../../../../lib/providers/geckoterminal.ts";
export const dynamic="force-dynamic";
const provider=createGeckoTerminal();
export async function GET(request:NextRequest,{params}:{params:Promise<{address:string}>}){
  const {address}=await params,q=request.nextUrl.searchParams;
  const raw=q.get("timeframe"),timeframe=raw==="hour"||raw==="minute"?raw:"day";
  const n=Number(q.get("limit")??"100"),limit=Number.isInteger(n)?Math.min(500,Math.max(1,n)):100;
  const aggregate=Number(q.get("aggregate")??"1");
  if(![1,4,5,12,15].includes(aggregate))return NextResponse.json({ok:false,error:"aggregate must be one of 1, 4, 5, 12 or 15"},{status:400});
  try{
    const result=await provider.poolOhlcv(address,{timeframe,aggregate:aggregate as 1|4|12|5|15,limit});
    return NextResponse.json({ok:true,source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,timeframe,limit,data:result.data},{headers:{"Cache-Control":"public, s-maxage=30, stale-while-revalidate=60"}});
  }catch(error){const message=error instanceof Error?error.message:"OHLCV request failed";return NextResponse.json({ok:false,source:"geckoterminal",error:message},{status:/invalid.*address|base58/i.test(message)?400:502});}
}
