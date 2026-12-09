import type { ReactNode } from "react";
import type { Meta } from "../lib/http.ts";
import { ageLabel } from "../lib/format.ts";

export function Shell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (<><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}{children}</>);
}

/** Every data surface shows where data came from and how fresh it is. */
export function Provenance({ meta }: { meta: Meta }) {
  return (
    <p className="muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
      Source: {meta.source} · fetched {ageLabel(meta.fetchedAt)}{meta.cached ? " (cached)" : ""}
      {meta.stale && <span className="warn"> · STALE: provider unavailable, showing last known data</span>}
    </p>
  );
}

export function ErrorState({ source, error }: { source: string; error: unknown }) {
  return (
    <div className="banner err" role="alert">
      <strong>{source} is unavailable.</strong> <span className="muted">{error instanceof Error ? error.message : "Unknown error"}. No data is shown rather than guessed data. See Data Health.</span>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="muted">{children}</p>;
}
