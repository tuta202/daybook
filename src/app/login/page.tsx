import type { Metadata } from "next";
import { Icon, Logo } from "@/components/icons";
import { SignInForm } from "@/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

/** What the app is for, drawn as a tiny static "Today": three things, one done. */
function Preview() {
  const rows = [
    { t: "Outline chapter two", g: "Write the book", done: true },
    { t: "Run 5 km", g: "Run a 10k", done: false },
    { t: "Call the dentist", g: null, done: false },
  ];
  return (
    <div aria-hidden className="w-full max-w-sm rotate-[-2deg] rounded-3xl bg-card p-5 shadow-pop">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">The 3 that matter</p>
      <ul className="mt-3 space-y-1">
        {rows.map((r) => (
          <li key={r.t} className="flex items-center gap-3 rounded-2xl px-1 py-2">
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${r.done ? "border-moss bg-moss text-card" : "border-line-strong"}`}>
              {r.done && <Icon name="check" size={13} strokeWidth={3.4} />}
            </span>
            <span className="min-w-0">
              <span className={`block text-[0.9375rem] ${r.done ? "text-faint line-through" : ""}`}>{r.t}</span>
              {r.g && (
                <span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <span className="size-1.5 rounded-full bg-accent" />
                  {r.g}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-accent-soft px-14 py-12 lg:flex">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-accent/10 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <Logo size={38} />
          <span className="font-serif text-2xl font-semibold tracking-tight">Daybook</span>
        </div>
        <div className="relative">
          <h2 className="max-w-md text-5xl leading-[1.08]">Goals for the year. Three things for today.</h2>
          <p className="mt-5 max-w-sm text-lg text-muted">Break a year into quarters, months and weeks, then each morning pick what matters.</p>
          <div className="mt-12 flex justify-start pl-4">
            <Preview />
          </div>
        </div>
        <p className="relative text-sm text-muted">One day at a time.</p>
      </section>

      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm animate-rise">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo size={40} />
            <span className="font-serif text-2xl font-semibold tracking-tight">Daybook</span>
          </div>
          <h1 className="text-4xl">Welcome back</h1>
          <p className="mb-8 mt-2 text-muted">Sign in to see your day.</p>
          <div className="rounded-3xl bg-card p-5 shadow-card sm:p-6">
            <SignInForm />
          </div>
          <p className="mt-6 text-sm leading-relaxed text-faint">
            There is no sign-up here. Use the account you already have for CloudCert Prep, or ask the person who runs it to add you.
          </p>
        </div>
      </section>
    </main>
  );
}
