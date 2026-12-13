import {loadConfig} from "../../../lib/env.ts";
import {createXSearch} from "../../../lib/providers/x.ts";
import {Shell,Provenance,ErrorState,Empty} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const cfg=loadConfig();
export default async function NarrativeRadar({searchParams}:{searchParams:Promise<{q?:string;cursor?:string}>}){
  const params=await searchParams,q=(params.q??"").trim(),cursor=(params.cursor??"").trim();
  let result:Awaited<ReturnType<ReturnType<typeof createXSearch>["searchRecent"]>>|null=null,error="";
  if(q&&cfg.xApiBearerToken){try{result=await createXSearch(cfg.xApiBearerToken).searchRecent(q,20,cursor||undefined);}catch(e){error=e instanceof Error?e.message:"X API request failed";}}
  return <Shell title="Narrative Radar" sub="Search recent public X conversations and inspect engagement signals. Historical mention spikes and on-chain correlation are not yet computed.">
    <section className="card"><h2>Recent X mentions</h2>
      <form method="get" className="row"><input name="q" type="text" defaultValue={q} placeholder="Search phrase, token symbol or project name" aria-label="X search query"/><button className="btn" type="submit">Search X</button></form>
      {!cfg.xApiBearerToken&&<div className="banner" style={{marginTop:12}}>X_API_BEARER_TOKEN is not configured. Add an eligible X API bearer token to enable recent search. No social data is fabricated.</div>}
      {error&&<ErrorState source="X API" error={new Error(error)}/>}
      {!q&&<Empty>Enter a token, project or narrative phrase to search recent public X posts.</Empty>}
      {q&&cfg.xApiBearerToken&&result&&result.data.data.length===0&&<Empty>No recent posts matched this query.</Empty>}
      {result&&<><p className="muted">{result.data.resultCount} posts returned by X for this query. This is a recent-search sample, not a complete mention count.</p>
        <div className="col">{result.data.data.map(post=><article className="card" key={post.id}>
          <div className="row" style={{justifyContent:"space-between"}}><strong>{post.displayName||post.username||"X user"} {post.verified?"✓":""}</strong><span className="muted">{post.createdAt?new Date(post.createdAt).toLocaleString():""}</span></div>
          <p style={{whiteSpace:"pre-wrap"}}>{post.text}</p>
          <div className="row muted"><span>@{post.username??"unknown"}</span><span>♥ {post.likes}</span><span>↻ {post.reposts}</span><span>Replies {post.replies}</span><span>Views {post.impressions??"n/a"}</span><a href={"https://x.com/i/status/"+encodeURIComponent(post.id)} target="_blank" rel="noreferrer">Open post ↗</a></div>
        </article>)}</div>
        <Provenance meta={result.meta}/>
        {result.data.nextToken&&<a className="btn ghost" href={"/narrative-radar?q="+encodeURIComponent(q)+"&cursor="+encodeURIComponent(result.data.nextToken)}>Load next results ↗</a>}
      </>}
      <p className="muted">Current scope: recent X search and public engagement metrics. Mention spike detection, Telegram ingestion, historical storage, sentiment classification and on-chain correlation are not implemented.</p>
    </section>
  </Shell>;
}
