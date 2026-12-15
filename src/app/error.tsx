"use client";

import { Icon } from "@/components/icons";
import { Button } from "@/components/ui";

/** `retry` asks the server again; `reset` would only redraw what already failed. */
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-6 text-center">
      <span className="mb-5 flex size-16 items-center justify-center rounded-3xl bg-danger-soft text-danger">
        <Icon name="sparkle" size={30} />
      </span>
      <h1 className="mb-2 text-3xl">Something went wrong</h1>
      <p className="mb-6 text-muted">Nothing you saved is lost. Try again, and if it keeps happening, come back in a minute.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
