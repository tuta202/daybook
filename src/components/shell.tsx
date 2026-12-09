"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, Logo, type IconName } from "@/components/icons";
import { settleBeforeSignOut } from "@/components/offline";
import { openQuickAdd } from "@/components/quick-add";
import { ThemeToggle } from "@/components/theme-toggle";
import { Kbd } from "@/components/ui";
import { cn } from "@/lib/cn";

/** `also`: other places that belong under the same tab (habits are managed from Goals). */
const NAV: { href: string; label: string; icon: IconName; also?: string[] }[] = [
  { href: "/today", label: "Today", icon: "sun" },
  { href: "/goals", label: "Goals", icon: "target", also: ["/habits"] },
  { href: "/review", label: "Review", icon: "chart" },
];

export function Shell({ email, quickAdd, children }: { email: string; quickAdd: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const under = (p: string, href: string) => p === href || p.startsWith(`${href}/`);
  const active = (n: (typeof NAV)[number]) => [n.href, ...(n.also ?? [])].some((h) => under(pathname, h));
  const current = NAV.findIndex(active);
  // The page slides the way the tabs run: towards Review is forward, towards Today is back.
  const slide = (i: number) => (current < 0 || i === current ? undefined : [i > current ? "nav-forward" : "nav-back"]);
  const initial = (email.trim()[0] ?? "?").toUpperCase();

  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:shadow-pop">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-paper/70 px-4 py-6 backdrop-blur-xl lg:flex">
        <Link href="/today" className="mb-8 flex items-center gap-3 rounded-xl px-2 py-1">
          <Logo size={34} />
          <span className="font-serif text-[1.375rem] font-semibold tracking-tight">Daybook</span>
        </Link>

        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="mb-6 flex min-h-11 items-center gap-2.5 rounded-xl bg-accent px-3.5 text-sm font-semibold text-on-accent shadow-button transition-[background-color,box-shadow,transform] hover:bg-accent-hover hover:shadow-lift active:scale-[0.98]"
        >
          <Icon name="plus" size={18} strokeWidth={2.4} />
          Add task
          <Kbd className="ml-auto bg-white/20 text-on-accent shadow-none">N</Kbd>
        </button>

        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((n, i) => {
            const on = active(n);
            return (
              <Link
                key={n.href}
                href={n.href}
                transitionTypes={slide(i)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium transition-[background-color,box-shadow,color]",
                  on ? "bg-card text-ink shadow-card" : "text-muted hover:bg-ink/5 hover:text-ink",
                )}
              >
                <Icon name={n.icon} size={20} className={cn("transition-colors", on ? "text-accent" : "text-faint group-hover:text-ink")} />
                {n.label}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle className="mt-auto mb-3" />
        <div className="flex items-center gap-3 rounded-2xl p-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent" aria-hidden>
            {initial}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm text-muted" title={email}>
            {email}
          </p>
          <form
            action="/auth/signout"
            method="post"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              await settleBeforeSignOut();
              form.submit();
            }}
          >
            <button type="submit" aria-label="Sign out" title="Sign out" className="flex size-9 items-center justify-center rounded-lg text-faint transition-colors hover:bg-ink/5 hover:text-ink">
              <Icon name="logout" size={18} />
            </button>
          </form>
        </div>
      </aside>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 rounded-3xl bg-card/85 p-1.5 shadow-pop backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto flex max-w-sm">
          {NAV.map((n, i) => {
            const on = active(n);
            return (
              <Link
                key={n.href}
                href={n.href}
                transitionTypes={slide(i)}
                aria-current={on ? "page" : undefined}
                className={cn("flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.6875rem] font-semibold transition-colors", on ? "bg-accent-soft text-accent" : "text-muted active:bg-ink/5")}
              >
                <Icon name={n.icon} size={22} strokeWidth={on ? 2.1 : 1.8} />
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main id="main" className="mx-auto w-full max-w-[68rem] px-4 pb-48 pt-6 sm:px-8 lg:pb-16 lg:pt-12">
        {children}
      </main>
      {quickAdd}
    </div>
  );
}
