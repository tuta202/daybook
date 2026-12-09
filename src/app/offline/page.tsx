import { Icon } from "@/components/icons";

export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-6 text-center">
      <span className="mb-5 flex size-16 items-center justify-center rounded-3xl bg-accent-soft text-accent">
        <Icon name="wifiOff" size={30} />
      </span>
      <h1 className="mb-2 text-3xl">You are offline</h1>
      <p className="mb-6 text-muted">This page has not been opened on this device yet, so there is nothing to show. Screens you opened before still open, and ticks and new tasks wait on your device until you are back online.</p>
      <a href="/today" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent shadow-button transition-colors hover:bg-accent-hover active:scale-[0.97]">
        Try again
      </a>
    </main>
  );
}
