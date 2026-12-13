import { NextRequest,NextResponse } from "next/server";
import { createGeckoTerminal } from "../../../../../lib/providers/geckoterminal.ts";
import { calculatePulse } from "../../../../../radar/pulse-score.ts";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
export async function GET(request:NextRequest){
  try{
    const result=await terminal.trendingPools();
    const rows=result.data.map(pool=>({name:pool.name,poolAddress:pool.address,baseTokenMint:pool.baseTokenAddress,dex:pool.dex,liquidityUsd:pool.liquidityUsd,volume24hUsd:pool.volume24hUsd,change24hPct:pool.change24hPct,pulse:calculatePulse({liquidityUsd:pool.liquidityUsd,volume24hUsd:pool.volume24hUsd,change24hPct:pool.change24hPct})}))
      .sort((a,b)=>(b.pulse.score??-1)-(a.pulse.score??-1)).slice(0,20);
    const generatedAt=new Date().toISOString(),format=request.nextUrl.searchParams.get("format");
    if(format==="csv"){
      const header=["name","poolAddress","baseTokenMint","dex","liquidityUsd","volume24hUsd","change24hPct","pulseScore","coverage"];
      const escape=(v:unknown)=>{const s=v==null?"":String(v);return '"'+s.replace(/"/g,'""')+'"';};
      const lines=[header.join(","),...rows.map(row=>[row.name,row.poolAddress,row.baseTokenMint,row.dex,row.liquidityUsd,row.volume24hUsd,row.change24hPct,row.pulse.score,row.pulse.coverage].map(escape).join(","))];
      return new NextResponse(lines.join("\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=impulze-daily-pulse.csv","Cache-Control":"public, s-maxage=30, stale-while-revalidate=60"}});
    }
    return NextResponse.json({ok:true,report:"daily-pulse",generatedAt,source:result.meta.source,cached:result.meta.cached,stale:result.meta.stale,data:rows},{headers:{"Cache-Control":"public, s-maxage=30, stale-while-revalidate=60"}});
  }catch(error){return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Daily report unavailable"},{status:502});}
}
