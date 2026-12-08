export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 text-center">
      <h1 className="mb-2 text-3xl">You are offline</h1>
      <p className="text-muted">Daybook needs a connection to load your day. Your last changes are saved. Try again when you are back online.</p>
    </main>
  );
}
