"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/today", label: "Today", icon: "M12 3v2m0 14v2M5.6 5.6 7 7m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" },
  { href: "/goals", label: "Goals", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-3a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" },
  { href: "/review", label: "Review", icon: "M4 19V5m0 14h16M8 15v-4m4 4V8m4 7v-6" },
] as const;

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Narrow paper rail on a desktop, tab bar along the bottom on a phone. Same three places in both. */
export function Shell({ email, quickAdd, children }: { email: string; quickAdd: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return (
    <div className="min-h-screen lg:pl-24">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:inset-y-0 lg:right-auto lg:w-24 lg:border-r lg:border-t-0 lg:pb-0">
        <div className="mx-auto flex max-w-md justify-around lg:max-w-none lg:flex-col lg:items-center lg:gap-1 lg:pt-6">
          <p className="hidden font-serif text-lg font-semibold lg:mb-4 lg:block">Daybook</p>
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-3 text-xs font-medium lg:min-h-0 lg:w-20 lg:flex-none lg:rounded-xl lg:py-3",
                active(n.href) ? "text-accent lg:bg-accent-soft" : "text-muted hover:text-ink lg:hover:bg-accent-soft/60",
              )}
            >
              <Icon d={n.icon} />
              {n.label}
            </Link>
          ))}
          <div className="hidden lg:mt-auto lg:mb-5 lg:flex lg:flex-col lg:items-center lg:gap-2">
            <form action="/auth/signout" method="post">
              <button type="submit" aria-label="Sign out" title={`Sign out ${email}`} className="min-h-9 rounded-lg px-2 text-xs text-faint hover:text-ink">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </nav>

      <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-10">
        {children}
      </main>
      {quickAdd}
    </div>
  );
}
