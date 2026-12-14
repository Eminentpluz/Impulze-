import { redirect } from "next/navigation";

/** Market anomaly scanning now lives in Pulse Radar; token-specific investigations live in AI Investigation. */
export default async function MarketCrimeScene({searchParams}:{searchParams:Promise<{mint?:string}>}) {
  const mint = ((await searchParams).mint ?? "").trim();
  if (mint) redirect("/investigation?mint=" + encodeURIComponent(mint));
  redirect("/radar?view=anomalies");
}
