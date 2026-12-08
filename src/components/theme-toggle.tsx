"use client";

import { useEffect, useId, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";
import { THEME_KEY } from "@/lib/theme";

type Theme = "system" | "light" | "dark";
const EVENT = "daybook:theme";
const BROWSER_BAR = { light: "#f6f1e8", dark: "#161310" } as const;

function read(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

/** The browser's address bar colour follows the page; a forced theme overrides the system pair the page declared. */
function syncBar(theme: Theme) {
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const media = m.media || "";
    const own = media.includes("dark") ? BROWSER_BAR.dark : BROWSER_BAR.light;
    m.content = theme === "system" ? own : BROWSER_BAR[theme];
  }
}

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.dataset.theme = theme;
  syncBar(theme);
}

function choose(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode or blocked storage: the choice still applies until the page is closed.
  }
  apply(theme);
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb); // another tab changed it
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

/** Keeps the browser bar colour in step with a theme chosen on an earlier visit. */
export function ThemeSync() {
  useEffect(() => {
    syncBar(read());
  }, []);
  return null;
}

const OPTIONS: { value: Theme; label: string; icon: IconName }[] = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "system", label: "System", icon: "monitor" },
  { value: "dark", label: "Dark", icon: "moon" },
];

/** Light, follow the system, or dark. Real radio buttons drawn as one control; the choice is remembered on this device. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  const group = useId(); // two toggles can be on one page (sidebar and phone footer); each is its own radio group
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("grid grid-cols-3 gap-1 rounded-xl bg-ink/[0.06] p-1", className)}>
      {OPTIONS.map((o) => (
        <label
          key={o.value}
          title={o.label}
          className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-faint transition-[background-color,box-shadow,color] duration-150 hover:text-ink lg:min-h-9 has-checked:bg-card has-checked:text-accent has-checked:shadow-card has-focus-visible:ring-2 has-focus-visible:ring-accent"
        >
          <input type="radio" name={group} value={o.value} checked={theme === o.value} onChange={() => choose(o.value)} className="sr-only" />
          <Icon name={o.icon} size={17} />
          <span className="sr-only">{o.label}</span>
        </label>
      ))}
    </div>
  );
}
