import Link from "next/link";
import { Icon } from "@/components/icons";
import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-6 text-center">
      <span className="mb-5 flex size-16 items-center justify-center rounded-3xl bg-accent-soft text-accent">
        <Icon name="inbox" size={30} />
      </span>
      <h1 className="mb-2 text-3xl">Nothing here</h1>
      <p className="mb-6 text-muted">That page does not exist, or it was deleted.</p>
      <LinkButton href="/today" variant="primary">
        Back to Today
      </LinkButton>
      <Link href="/goals" className="mt-3 text-sm font-semibold text-muted underline-offset-2 hover:text-ink hover:underline">
        See your goals
      </Link>
    </main>
  );
}
