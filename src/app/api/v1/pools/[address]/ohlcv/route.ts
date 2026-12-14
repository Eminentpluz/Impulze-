import { NextRequest,NextResponse } from "next/server";
import { createGeckoTerminal } from "../../../../../../lib/providers/geckoterminal.ts";
export const dynamic="force-dynamic";
const provider=createGeckoTerminal();
export async function GET(request:NextRequest,{params}:{params:Promise<{address:string}>}){
  const {address}=await params,q=request.nextUrl.searchParams;
  const raw=q.get("timeframe"),timeframe=raw==="hour"||raw==="minute"?raw:"day";
  const n=Number(q.get("limit")??"100"),limit=Number.isInteger(n)?Math.min(500,Math.max(1,n)):100;
  const aggregate=Number(q.get("aggregate")??"1");
  const beforeRaw=q.get("before_timestamp"),beforeTimestamp=beforeRaw===null?undefined:Number(beforeRaw);
  if(beforeTimestamp!==undefined&&(!Number.isInteger(beforeTimestamp)||beforeTimestamp<=0))return NextResponse.json({ok:false,error:"before_timestamp must be a positive Unix timestamp"},{status:400});
  const allowed=timeframe==="day"?[1]:timeframe==="hour"?[1,4,12]:[1,5,15];
  if(!allowed.includes(aggregate))return NextResponse.json({ok:false,error:"aggregate is not valid for the selected timeframe"},{status:400});
  try{
    const result=await provider.poolOhlcv(address,{timeframe,aggregate:aggregate as 1|4|12|5|15,limit,...(beforeTimestamp?{beforeTimestamp}:{})});
    return NextResponse.json({ok:true,source:result.meta.source,fetchedAt:new Date(result.meta.fetchedAt).toISOString(),cached:result.meta.cached,stale:result.meta.stale,timeframe,limit,beforeTimestamp:beforeTimestamp??null,data:result.data},{headers:{"Cache-Control":"public, s-maxage=30, stale-while-revalidate=60"}});
  }catch(error){const message=error instanceof Error?error.message:"OHLCV request failed";return NextResponse.json({ok:false,source:"geckoterminal",error:message},{status:/invalid.*address|base58/i.test(message)?400:502});}
}
