import type { Metadata } from "next";
import { SignInForm } from "@/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-10">
      <p className="text-sm text-faint">Welcome to</p>
      <h1 className="mb-1 text-4xl">Daybook</h1>
      <p className="mb-8 text-muted">Goals for the year, a plan for the month, three things for today.</p>
      <div className="rounded-2xl border border-line bg-card p-5 shadow-paper">
        <SignInForm />
      </div>
      <p className="mt-5 text-sm text-faint">
        There is no sign-up here. Use the account you already have for CloudCert Prep, or ask the person who runs it to add you.
      </p>
    </main>
  );
}
