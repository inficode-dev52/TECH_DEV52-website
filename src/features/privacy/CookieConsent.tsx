import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  loadLocalCookiePrefs,
  localConsentVersionMatches,
  saveCookieConsent
} from "../../services/consent";
import type { CookiePreferences } from "../../types";
import { onOpenCookiePreferences } from "./cookieBus";
import { Button } from "../../components/ui";

const DEFAULTS: CookiePreferences = { essential: true, analytics: false, marketing: false, preferences: false };

function Switch({
  checked,
  onChange,
  label,
  description,
  disabled
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description: string;
  disabled?: boolean;
}) {
  return (
    <div className="cookie-pref-row">
      <div>
        <strong style={{ fontSize: "0.9rem" }}>{label}</strong>
        <p className="mb-0 small" style={{ color: "#b9c1d4" }}>{description}</p>
      </div>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

export default function CookieConsent() {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [prefs, setPrefs] = useState<CookiePreferences>(DEFAULTS);

  useEffect(() => {
    const stored = loadLocalCookiePrefs();
    if (!stored || !localConsentVersionMatches()) {
      setVisible(true);
    } else {
      setPrefs(stored);
    }
    return onOpenCookiePreferences(() => {
      setCustomizing(true);
      setVisible(true);
    });
  }, []);

  const commit = useCallback(
    async (next: CookiePreferences) => {
      setPrefs(next);
      setVisible(false);
      setCustomizing(false);
      await saveCookieConsent(user?.uid ?? null, next);
      window.dispatchEvent(new CustomEvent("td52-cookie-prefs", { detail: next }));
    },
    [user]
  );

  if (!visible) return null;

  return (
    <div className="cookie-banner" role="dialog" aria-label="Cookie preferences" aria-modal="false">
      <h2>Cookie preferences</h2>
      <p>
        Essential cookies keep the site working. Optional analytics and marketing technologies only run with your
        consent. Read our{" "}
        <a href="/cookies" style={{ color: "#8ea2ff" }}>
          Cookie Policy
        </a>
        .
      </p>
      {customizing ? (
        <div>
          <Switch
            label="Essential"
            description="Required for sign-in, security and core functionality. Always on."
            checked
            disabled
            onChange={() => undefined}
          />
          <Switch
            label="Preferences"
            description="Remembers interface choices such as display preferences."
            checked={prefs.preferences}
            onChange={(v) => setPrefs((p) => ({ ...p, preferences: v }))}
          />
          <Switch
            label="Analytics"
            description="Helps us understand how the site is used. No advertising profiles."
            checked={prefs.analytics}
            onChange={(v) => setPrefs((p) => ({ ...p, analytics: v }))}
          />
          <Switch
            label="Marketing"
            description="Measures the reach of campaigns and enables marketing cookies."
            checked={prefs.marketing}
            onChange={(v) => setPrefs((p) => ({ ...p, marketing: v }))}
          />
          <div className="cookie-banner-actions">
            <Button onClick={() => void commit(prefs)}>Save preferences</Button>
            <Button variant="secondary" onClick={() => setCustomizing(false)}>
              Back
            </Button>
          </div>
        </div>
      ) : (
        <div className="cookie-banner-actions">
          <Button onClick={() => void commit({ essential: true, analytics: true, marketing: true, preferences: true })}>
            Accept all
          </Button>
          <Button
            variant="secondary"
            onClick={() => void commit({ essential: true, analytics: false, marketing: false, preferences: false })}
          >
            Reject optional
          </Button>
          <Button variant="secondary" onClick={() => setCustomizing(true)}>
            Customize
          </Button>
        </div>
      )}
    </div>
  );
}
