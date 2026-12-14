"use client";

import { useEffect, useState } from "react";

type Preferences = {
  theme: "dark" | "light";
  motion: boolean;
  compact: boolean;
  accent: "violet" | "cyan";
};

const DEFAULTS: Preferences = {
  theme: "dark",
  motion: true,
  compact: false,
  accent: "violet",
};
const STORAGE_KEY = "impulze:preferences:v1";

function readPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    return {
      theme: parsed.theme === "light" ? "light" : "dark",
      motion: typeof parsed.motion === "boolean" ? parsed.motion : DEFAULTS.motion,
      compact: typeof parsed.compact === "boolean" ? parsed.compact : DEFAULTS.compact,
      accent: parsed.accent === "cyan" ? "cyan" : "violet",
    };
  } catch {
    return DEFAULTS;
  }
}

function Toggle({ checked, onChange, label, description }: {
  checked: boolean; onChange: (value: boolean) => void; label: string; description: string;
}) {
  return (
    <div className="settings-row">
      <div className="settings-copy"><strong>{label}</strong><p>{description}</p></div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label}
        className={`settings-switch${checked ? " is-on" : ""}`} onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setPreferences(readPreferences());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = preferences.theme;
    document.documentElement.dataset.motion = preferences.motion ? "on" : "off";
    document.documentElement.dataset.density = preferences.compact ? "compact" : "comfortable";
    document.documentElement.dataset.accent = preferences.accent;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    setSaved(true);
    const timeout = window.setTimeout(() => setSaved(false), 1400);
    return () => window.clearTimeout(timeout);
  }, [preferences, ready]);

  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setPreferences(DEFAULTS);
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div><p className="settings-eyebrow">PERSONAL WORKSPACE</p><h1>Settings</h1>
          <p className="sub">Tune how Impulze looks and behaves on this device.</p></div>
        <span className="settings-saved" aria-live="polite">{saved ? "Saved" : ready ? "Auto-save on" : "Loading…"}</span>
      </div>

      <section className="card settings-section">
        <div className="settings-section-head"><div><h2>Appearance</h2><p>Choose the workspace theme used across every page.</p></div><span className="settings-icon">◐</span></div>
        <div className="settings-theme-options" role="group" aria-label="Colour theme">
          <button type="button" className={preferences.theme === "dark" ? "selected" : ""} aria-pressed={preferences.theme === "dark"} onClick={() => update("theme", "dark")}><span className="theme-preview theme-preview-dark">◐</span><span><strong>Dark</strong><small>Original Impulze look</small></span></button>
          <button type="button" className={preferences.theme === "light" ? "selected" : ""} aria-pressed={preferences.theme === "light"} onClick={() => update("theme", "light")}><span className="theme-preview theme-preview-light">☼</span><span><strong>Light</strong><small>Bright workspace</small></span></button>
        </div>
      </section>

      <section className="card settings-section">
        <div className="settings-section-head"><div><h2>Experience</h2><p>Control motion and information density across the workspace.</p></div><span className="settings-icon">Aa</span></div>
        <Toggle checked={preferences.motion} onChange={(v) => update("motion", v)} label="Interface animations"
          description="Enable smooth page transitions, hover feedback and animated visual details. Respects your device's reduced-motion preference." />
        <Toggle checked={preferences.compact} onChange={(v) => update("compact", v)} label="Compact layout"
          description="Reduce card spacing and padding to fit more market information on screen." />
      </section>

      <section className="card settings-section">
        <div className="settings-section-head"><div><h2>Accent colour</h2><p>Choose the highlight colour used across supported interface elements.</p></div><span className="settings-icon">◈</span></div>
        <div className="settings-accent-options" role="group" aria-label="Accent colour">
          <button type="button" className={preferences.accent === "violet" ? "selected" : ""} aria-pressed={preferences.accent === "violet"} onClick={() => update("accent", "violet")}><i className="accent-swatch violet" />Violet</button>
          <button type="button" className={preferences.accent === "cyan" ? "selected" : ""} aria-pressed={preferences.accent === "cyan"} onClick={() => update("accent", "cyan")}><i className="accent-swatch cyan" />Cyan</button>
        </div>
      </section>

      <section className="card settings-info">
        <h2>Workspace storage</h2>
        <p>These preferences are saved in this browser only. They are not synced across devices or accounts. Clearing browser site data resets them.</p>
        <div className="settings-actions"><span className="muted">Preference version 1.1</span><button className="btn ghost" type="button" onClick={reset}>Reset preferences</button></div>
      </section>
      <p className="settings-footnote">API credentials, provider billing, account security and server integrations are managed outside this personal settings page. Secret keys are never displayed here.</p>
    </div>
  );
}
