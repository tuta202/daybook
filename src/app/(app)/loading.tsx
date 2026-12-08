/** Shown inside the shell while a page loads: the outline of a page, so the screen does not jump when the content arrives. */
function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-2xl bg-ink/[0.06] ${className}`} />;
}

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true">
      <div className="mb-8 space-y-3">
        <Bone className="h-4 w-28" />
        <Bone className="h-10 w-72 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem]">
        <div className="space-y-6">
          <Bone className="h-64 rounded-3xl" />
          <Bone className="h-44 rounded-3xl" />
        </div>
        <div className="space-y-6">
          <Bone className="h-40 rounded-3xl" />
          <Bone className="h-32 rounded-3xl" />
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
