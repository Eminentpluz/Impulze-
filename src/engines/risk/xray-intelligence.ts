import { isSolanaAddress } from "../../lib/validate.ts";
import type { Check } from "../../lib/providers/types.ts";

export interface XRayIntel {
  holderChecks: Check[];
  liquidityChecks: Check[];
  extensionChecks: Check[];
  creatorChecks: Check[];
  holders: { owner: string; ownerResolved: boolean; amount: string; sharePct: number }[];
  pools: { name: string; liquidityUsd: number; volume24hUsd: number }[];
  extensions: string[];
  deployerCandidate: string | null;
  recentMintSignatures: number | null;
  limitations: string[];
}

type RpcEnvelope = { result?: unknown; error?: { message?: string } };
const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

async function rpc(url: string, method: string, params: unknown[]): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Solana RPC HTTP ${response.status}`);
  const body = await response.json() as RpcEnvelope;
  if (body.error) throw new Error(body.error.message || "Solana RPC error");
  return body.result;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function formatUnits(raw: bigint, decimals: number): string {
  if (decimals <= 0) return raw.toString();
  const digits = raw.toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function check(id: string, label: string, status: Check["status"], evidence: string, source: string): Check {
  return { id, label, status, evidence, source };
}

export async function loadXRayIntel(mint: string, rpcUrl: string): Promise<XRayIntel> {
  if (!isSolanaAddress(mint)) throw new Error("Invalid Solana mint address");
  const source = "solana-mainnet-rpc";
  const limitations = [
    "Largest-account data covers only the top 20 token accounts, not every holder; pools, exchanges and program accounts may be included.",
    "GeckoTerminal liquidity is a live pool snapshot. It does not prove LP tokens are locked or burned.",
    "The oldest fee payer in the sampled mint-signature history is not necessarily the creator and is not verified attribution or a complete wallet-history investigation.",
    "No transaction-level honeypot or sellability simulation is performed.",
    "Token-2022 extension data is reported only when the RPC returns parsed extension metadata; unsupported or unparsed extensions remain unverified.",
  ];

  const [largestResult, supplyResult, mintInfoResult, signaturesResult, poolsResult] = await Promise.allSettled([
    rpc(rpcUrl, "getTokenLargestAccounts", [mint, { commitment: "confirmed" }]),
    rpc(rpcUrl, "getTokenSupply", [mint, { commitment: "confirmed" }]),
    rpc(rpcUrl, "getAccountInfo", [mint, { encoding: "jsonParsed", commitment: "confirmed" }]),
    rpc(rpcUrl, "getSignaturesForAddress", [mint, { limit: 100, commitment: "confirmed" }]),
    fetch(`https://api.geckoterminal.com/api/v2/networks/solana/tokens/${mint}/pools`, {
      headers: { accept: "application/json;version=20230203" }, cache: "no-store", signal: AbortSignal.timeout(10_000),
    }).then(async r => { if (!r.ok) throw new Error(`GeckoTerminal HTTP ${r.status}`); return r.json(); }),
  ]);

  const supplyRoot = supplyResult.status === "fulfilled" ? record(supplyResult.value) : null;
  const supplyValue = record(supplyRoot?.value);
  const supplyRaw = typeof supplyValue?.amount === "string" ? BigInt(supplyValue.amount) : null;
  const decimals = typeof supplyValue?.decimals === "number" ? supplyValue.decimals : 0;

  let holders: XRayIntel["holders"] = [];
  let holderChecks: Check[] = [];
  if (largestResult.status === "fulfilled" && supplyRaw !== null && supplyRaw > 0n) {
    const root = record(largestResult.value);
    const rows = Array.isArray(root?.value) ? root.value.map(record).filter((r): r is Record<string, unknown> => r !== null) : [];
    const addresses = rows.map(r => r.address).filter((v): v is string => typeof v === "string");
    let accountRows: unknown[] = [];
    if (addresses.length) {
      try {
        const accounts = await rpc(rpcUrl, "getMultipleAccounts", [addresses, { encoding: "jsonParsed", commitment: "confirmed" }]);
        const accountRoot = record(accounts);
        accountRows = Array.isArray(accountRoot?.value) ? accountRoot.value : [];
      } catch { /* account-owner resolution is optional; token-account concentration remains usable */ }
    }
    holders = rows.map((row, index) => {
      const raw = typeof row.amount === "string" ? BigInt(row.amount) : 0n;
      const account = record(accountRows[index]);
      const data = record(account?.data);
      const parsed = record(data?.parsed);
      const info = record(parsed?.info);
      const ownerResolved = typeof info?.owner === "string";
      const owner = ownerResolved ? info.owner as string : typeof row.address === "string" ? row.address : "unknown";
      const amount = formatUnits(raw, decimals);
      return { owner, ownerResolved, amount, sharePct: Number((raw * 1_000_000n) / supplyRaw) / 10_000 };
    }).sort((a,b) => b.sharePct-a.sharePct);
    const top10 = holders.slice(0,10).reduce((sum,row)=>sum+row.sharePct,0);
    holderChecks = [
      check("top-holder-concentration", "Top 10 account concentration", rows.length === 0 ? "unknown" : top10 >= 70 ? "warn" : "pass",
        rows.length ? `Top 10 token accounts represent ${top10.toFixed(2)}% of reported supply. 70% is a heuristic alert threshold, not a safety boundary. Top 20 accounts only; accounts are not guaranteed to be independent holders.` : "RPC returned no largest-account rows; concentration was not calculated.", source),
      check("holder-owner-resolution", "Wallet owner resolution", rows.length === 0 || holders.some(h=>!h.ownerResolved) ? "unknown" : "pass",
        rows.length === 0 ? "No holder rows were returned." : holders.some(h=>!h.ownerResolved) ? "Some rows show token-account addresses because owner metadata could not be resolved." : "Owner addresses resolved from RPC account metadata; exchange and program accounts may still be present.", source),
    ];
  } else {
    holderChecks = [check("holder-concentration", "Holder concentration", "unknown", "Largest-account or supply data unavailable; concentration was not calculated.", source)];
  }

  let extensions: string[] = [];
  let extensionChecks: Check[] = [];
  const mintRoot = mintInfoResult.status === "fulfilled" ? record(mintInfoResult.value) : null;
  const mintAccount = record(mintRoot?.value);
  const mintData = record(mintAccount?.data);
  const parsed = record(mintData?.parsed);
  const parsedInfo = record(parsed?.info);
  const extRows = Array.isArray(parsedInfo?.extensions) ? parsedInfo.extensions : null;
  if (mintAccount && mintAccount.owner === TOKEN_2022) {
    extensions = extRows ? extRows.map(row => {
      const r = record(row); return String(r?.extension ?? r?.type ?? "unidentified-extension");
    }) : [];
    extensionChecks = extRows
      ? extensions.map((name,i) => check(`token-extension-${i}`, name, "warn", `Token-2022 extension reported by RPC: ${name}. Its full behaviour is not simulated by this scan.`, source))
      : [check("token-2022-extensions", "Token-2022 extensions", "unknown", "Token-2022 mint detected, but parsed extension metadata was not returned. Extension risk remains unverified.", source)];
    if (extRows?.length === 0) extensionChecks = [check("token-2022-extensions", "Token-2022 extensions", "unknown", "RPC returned an empty extension list; this is not an independent binary-level extension audit.", source)];
  } else if (mintAccount && mintAccount.owner === SPL_TOKEN) {
    extensionChecks = [check("token-extensions", "Token extensions", "pass", "Classic SPL Token program; Token-2022 extensions do not apply to this mint.", source)];
  } else {
    extensionChecks = [check("token-extensions", "Token extensions", "unknown", "Mint program metadata unavailable.", source)];
  }

  let pools: XRayIntel["pools"] = [];
  let liquidityChecks: Check[] = [];
  if (poolsResult.status === "fulfilled") {
    const root = record(poolsResult.value);
    const data = Array.isArray(root?.data) ? root.data : [];
    pools = data.flatMap(item => {
      const attrs = record(record(item)?.attributes);
      if (!attrs) return [];
      const volume = record(attrs.volume_usd);
      return [{
        name: String(attrs.name ?? "Unnamed pool"),
        liquidityUsd: Number(attrs.reserve_in_usd ?? 0) || 0,
        volume24hUsd: Number(volume?.h24 ?? 0) || 0,
      }];
    }).sort((a,b)=>b.liquidityUsd-a.liquidityUsd).slice(0,10);
    const totalLiquidity = pools.reduce((sum,p)=>sum+p.liquidityUsd,0);
    liquidityChecks = [
      check("pool-liquidity", "Indexed pool liquidity", pools.length ? totalLiquidity < 10_000 ? "warn" : "pass" : "unknown",
        pools.length ? `${pools.length} indexed pools; combined reported liquidity $ ${totalLiquidity.toLocaleString("en-US",{maximumFractionDigits:0})}. Below $10,000 is flagged as a heuristic, not a universal safety boundary. Snapshot only.` : "No indexed pools returned for this mint.", "geckoterminal"),
      check("liquidity-lock", "Liquidity lock / burn", "unknown", "LP lock and burn ownership are not verified by this scan.", "not-inspected"),
    ];
  } else {
    liquidityChecks = [
      check("pool-liquidity", "Indexed pool liquidity", "unknown", "GeckoTerminal pool data unavailable; liquidity could not be assessed.", "geckoterminal"),
      check("liquidity-lock", "Liquidity lock / burn", "unknown", "LP lock and burn ownership are not verified by this scan.", "not-inspected"),
    ];
  }

  let deployerCandidate: string | null = null;
  let recentMintSignatures: number | null = null;
  let creatorChecks: Check[] = [];
  if (signaturesResult.status === "fulfilled" && Array.isArray(signaturesResult.value)) {
    const signatures = signaturesResult.value as Record<string, unknown>[];
    recentMintSignatures = signatures.length;
    const oldest = signatures.at(-1);
    const signature = typeof oldest?.signature === "string" ? oldest.signature : null;
    if (signature) {
      try {
        const tx = record(await rpc(rpcUrl, "getTransaction", [signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }]));
        const transaction = record(tx?.transaction);
        const message = record(transaction?.message);
        const keys = Array.isArray(message?.accountKeys) ? message.accountKeys : [];
        const first = record(keys[0]);
        const candidate = typeof keys[0] === "string" ? keys[0] : first?.pubkey;
        if (typeof candidate === "string") deployerCandidate = candidate;
      } catch { /* creation transaction may be outside RPC history or unavailable */ }
    }
    creatorChecks = [
      check("mint-deployer-candidate", "Oldest sampled fee payer candidate", deployerCandidate ? "warn" : "unknown",
        deployerCandidate ? `Observed fee payer candidate: ${deployerCandidate}. This is an on-chain transaction participant, not verified creator attribution.` : "Could not resolve the fee payer for the oldest signature in the returned sample.", source),
      check("creator-wallet-history", "Creator wallet history", "unknown", "Wallet funding, token launches, linked wallets and historical rug patterns are not assessed yet.", "not-inspected"),
    ];
  } else {
    creatorChecks = [check("creator-wallet-history", "Creator history", "unknown", "Mint signature history unavailable; creator attribution and history were not assessed.", source)];
  }

  return { holderChecks, liquidityChecks, extensionChecks, creatorChecks, holders, pools, extensions, deployerCandidate, recentMintSignatures, limitations };
}
