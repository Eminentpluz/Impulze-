import {createHttpClient,type HttpClient} from "../http.ts";
import {trackerFor} from "../health.ts";
import {isRecord} from "../validate.ts";
export interface XPost {id:string;text:string;authorId:string|null;createdAt:string|null;likes:number;reposts:number;replies:number;quotes:number;impressions:number|null;username:string|null;displayName:string|null;verified:boolean;}
export interface XSearchPage {data:XPost[];resultCount:number;nextToken:string|null;}
export function parseXSearch(json:unknown):XSearchPage{
  if(!isRecord(json))throw new Error("expected X API response object");
  const users=new Map<string,{username:string;name:string;verified:boolean}>();
  const included=isRecord(json.includes)&&Array.isArray(json.includes.users)?json.includes.users:[];
  for(const row of included){if(isRecord(row)&&typeof row.id==="string")users.set(row.id,{username:typeof row.username==="string"?row.username:"unknown",name:typeof row.name==="string"?row.name:"",verified:row.verified===true});}
  const rows=Array.isArray(json.data)?json.data:[];
  const data=rows.flatMap((row):XPost[]=>{
    if(!isRecord(row)||typeof row.id!=="string"||typeof row.text!=="string")return [];
    const metrics=isRecord(row.public_metrics)?row.public_metrics:{},authorId=typeof row.author_id==="string"?row.author_id:null,user=authorId?users.get(authorId):undefined;
    return [{id:row.id,text:row.text,authorId,createdAt:typeof row.created_at==="string"?row.created_at:null,likes:Number(metrics.like_count??0),reposts:Number(metrics.retweet_count??0),replies:Number(metrics.reply_count??0),quotes:Number(metrics.quote_count??0),impressions:typeof metrics.impression_count==="number"?metrics.impression_count:null,username:user?.username??null,displayName:user?.name??null,verified:user?.verified??false}];
  });
  const meta=isRecord(json.meta)?json.meta:{};
  return {data,resultCount:Number(meta.result_count??data.length),nextToken:typeof meta.next_token==="string"?meta.next_token:null};
}
export function createXSearch(bearerToken:string,client?:HttpClient){
  if(!bearerToken.trim())throw new Error("X_API_BEARER_TOKEN is required");
  const http=client??createHttpClient({source:"x-api",baseUrl:"https://api.x.com/2",headers:{Authorization:"Bearer "+bearerToken},minIntervalMs:5000,retries:0,cacheTtlMs:60_000,staleTtlMs:3*60_000,health:trackerFor("x-api")});
  return {
    id:"x-api" as const,
    searchRecent(query:string,maxResults=10,nextToken?:string){
      const q=query.trim().slice(0,512);
      if(!q)throw new Error("Search query is required");
      const limit=Math.min(100,Math.max(10,Math.floor(maxResults)));
      return http.get<XSearchPage>("/tweets/search/recent",{query:{query:q,max_results:limit,"tweet.fields":"created_at,public_metrics,lang,author_id","expansions":"author_id","user.fields":"username,name,verified",...(nextToken?{next_token:nextToken}:{})},validate:parseXSearch});
    },
  };
}
