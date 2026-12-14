import { createHttpClient, type HttpClient, type Result } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord } from "../validate.ts";
import type { MintAccount } from "./types.ts";

export const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

type ParsedMint = Omit<MintAccount, "mint"> & { owner: string };
export interface WalletTokenChange { mint: string; delta: string; decimals: number; }
export interface WalletActivity {
  signature: string; slot: number; blockTime: number | null; status: "success" | "failed";
  feeLamports: number | null; nativeLamportsDelta: string | null; tokenChanges: WalletTokenChange[];
}

export function parseMintAccount(json: unknown): ParsedMint | null {
  if (!isRecord(json) || !isRecord(json.result)) throw new Error("expected JSON-RPC result");
  const value = json.result.value;
  if (value === null) return null;
  if (!isRecord(value) || typeof value.owner !== "string" || !isRecord(value.data)) throw new Error("bad account");
  const parsed = value.data.parsed;
  if (!isRecord(parsed) || parsed.type !== "mint" || !isRecord(parsed.info)) throw new Error("account is not a token mint");
  const i = parsed.info;
  return { owner: value.owner, program: value.owner, decimals: Number(i.decimals), supplyRaw: String(i.supply), mintAuthority: typeof i.mintAuthority === "string" ? i.mintAuthority : null, freezeAuthority: typeof i.freezeAuthority === "string" ? i.freezeAuthority : null };
}

export function parseSignatures(json: unknown): string[] {
  if (!isRecord(json)) throw new Error("expected JSON-RPC response object");
  if (isRecord(json.error)) {
    const message = typeof json.error.message === "string" ? json.error.message : "RPC request failed";
    throw new Error(message);
  }
  if (!Array.isArray(json.result)) throw new Error("expected result signature array");
  return json.result.flatMap(row => isRecord(row) && typeof row.signature === "string" ? [row.signature] : []);
}

function uiAmount(raw: bigint, decimals: number): string {
  const negative = raw < 0n, absolute = negative ? -raw : raw;
  if (decimals <= 0) return (negative ? "-" : "") + absolute.toString();
  const digits = absolute.toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return (negative ? "-" : "") + whole + (fraction ? "." + fraction : "");
}

export function parseWalletActivity(json: unknown, address: string, signature: string): WalletActivity | null {
  if (!isRecord(json)) throw new Error("expected JSON-RPC response object");
  if (isRecord(json.error)) {
    const message = typeof json.error.message === "string" ? json.error.message : "RPC request failed";
    throw new Error(message);
  }
  if (!("result" in json)) throw new Error("expected transaction JSON-RPC result");
  const tx = json.result;
  if (tx === null) return null;
  if (!isRecord(tx) || !isRecord(tx.meta)) throw new Error("transaction metadata unavailable");
  const meta = tx.meta;
  const slot = Number(tx.slot);
  if (!Number.isFinite(slot)) throw new Error("transaction slot unavailable");
  const balances = (value: unknown) => Array.isArray(value) ? value.filter(isRecord) : [];
  const amounts = new Map<string, { pre: bigint; post: bigint; decimals: number }>();
  for (const row of balances(meta.preTokenBalances)) {
    if (row.owner !== address || typeof row.mint !== "string") continue;
    const ui = isRecord(row.uiTokenAmount) ? row.uiTokenAmount : {};
    amounts.set(String(row.accountIndex)+":"+row.mint,{pre:BigInt(String(ui.amount??"0")),post:0n,decimals:Number(ui.decimals??0)});
  }
  for (const row of balances(meta.postTokenBalances)) {
    if (row.owner !== address || typeof row.mint !== "string") continue;
    const ui = isRecord(row.uiTokenAmount) ? row.uiTokenAmount : {};
    const key=String(row.accountIndex)+":"+row.mint, prior=amounts.get(key);
    amounts.set(key,{pre:prior?.pre??0n,post:BigInt(String(ui.amount??"0")),decimals:Number(ui.decimals??prior?.decimals??0)});
  }
  const byMint = new Map<string,{delta:bigint;decimals:number}>();
  for(const [key,value] of amounts){
    const mint=key.slice(key.indexOf(":")+1), prior=byMint.get(mint);
    byMint.set(mint,{delta:(prior?.delta??0n)+(value.post-value.pre),decimals:value.decimals});
  }
  const tokenChanges=[...byMint.entries()].filter(([,v])=>v.delta!==0n).map(([mint,v])=>({mint,delta:uiAmount(v.delta,v.decimals),decimals:v.decimals}));
  const accountKeys = isRecord(tx.transaction) && isRecord(tx.transaction.message) && Array.isArray(tx.transaction.message.accountKeys) ? tx.transaction.message.accountKeys : [];
  const walletIndex=accountKeys.findIndex(key=>typeof key==="string"?key===address:isRecord(key)&&key.pubkey===address);
  const pre=Array.isArray(meta.preBalances)?meta.preBalances[walletIndex]:undefined;
  const post=Array.isArray(meta.postBalances)?meta.postBalances[walletIndex]:undefined;
  const nativeLamportsDelta=typeof pre==="number"&&typeof post==="number"?String(post-pre):null;
  return {
    signature, slot, blockTime: typeof tx.blockTime==="number"?tx.blockTime:null,
    status: meta.err===null?"success":"failed", feeLamports: typeof meta.fee==="number"?meta.fee:null,
    nativeLamportsDelta, tokenChanges,
  };
}

export interface SolanaRpc {
  getMint(mintAddress: string): Promise<Result<MintAccount>>;
  getWalletActivity(address: string, limit?: number): Promise<Result<WalletActivity[]>>;
}

export function createSolanaRpc(cfg: { url: string; isPublicDefault: boolean }, client?: HttpClient): SolanaRpc {
  const http=client??createHttpClient({source:"solana-rpc",baseUrl:cfg.url,minIntervalMs:cfg.isPublicDefault?250:0,cacheTtlMs:20_000,health:trackerFor("solana-rpc")});
  return {
    async getMint(mintAddress) {
      const mint=assertSolanaAddress(mintAddress);
      const res=await http.post<ParsedMint|null>("",{body:{jsonrpc:"2.0",id:1,method:"getAccountInfo",params:[mint,{encoding:"jsonParsed"}]},validate:parseMintAccount});
      if(res.data===null) throw new Error("Account not found on-chain");
      return {data:{mint,program:res.data.owner,decimals:res.data.decimals,supplyRaw:res.data.supplyRaw,mintAuthority:res.data.mintAuthority,freezeAuthority:res.data.freezeAuthority},meta:res.meta};
    },
    async getWalletActivity(address,limit=10) {
      const wallet=assertSolanaAddress(address), safeLimit=Math.min(25,Math.max(1,Math.floor(limit)));
      const signatures=await http.post<string[]>("",{body:{jsonrpc:"2.0",id:1,method:"getSignaturesForAddress",params:[wallet,{limit:safeLimit,commitment:"confirmed"}]},validate:parseSignatures});
      const started=Date.now();
      const transactions=await Promise.all(signatures.data.map(async signature=>{
        const result=await http.post<WalletActivity|null>("",{body:{jsonrpc:"2.0",id:signature,method:"getTransaction",params:[signature,{encoding:"jsonParsed",commitment:"confirmed",maxSupportedTransactionVersion:0}]},validate:json=>parseWalletActivity(json,wallet,signature)});
        return result.data;
      }));
      return {data:transactions.filter((row):row is WalletActivity=>row!==null),meta:{source:"solana-rpc",fetchedAt:Date.now(),cached:signatures.meta.cached,stale:signatures.meta.stale,latencyMs:Date.now()-started+signatures.meta.latencyMs}};
    },
  };
}
