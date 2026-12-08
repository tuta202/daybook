import { deleteTask, moveToToday, setFocus, toggleTask } from "@/app/actions";
import { Chip } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Task } from "@/lib/types";

const iconBtn = "flex size-11 items-center justify-center rounded-lg text-faint hover:bg-accent-soft hover:text-ink lg:size-8";

/** One task: tick it, pin it to today's three, or remove it. Plain forms, so it works before any script has loaded. */
export function TaskRow({ task, goalTitle, canPin, carried }: { task: Task; goalTitle?: string; canPin: boolean; carried?: boolean }) {
  const done = Boolean(task.done_at);
  return (
    <li className="group flex items-center gap-1 border-b border-line py-0.5 last:border-b-0">
      <form action={toggleTask.bind(null, task.id, !done)}>
        <button
          type="submit"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Mark not done" : "Mark done"}: ${task.title}`}
          className="flex size-11 items-center justify-center lg:size-9"
        >
          <span className={cn("flex size-6 items-center justify-center rounded-full border-2 transition-colors", done ? "border-moss bg-moss text-card" : "border-line-strong")}>
            {done && (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            )}
          </span>
        </button>
      </form>
      <div className="min-w-0 flex-1 py-1.5">
        <p className={cn("break-words text-base", done && "text-faint line-through")}>{task.title}</p>
        {goalTitle && <Chip tone="accent" className="mt-1 max-w-full truncate">{goalTitle}</Chip>}
      </div>
      {carried && (
        <form action={moveToToday.bind(null, task.id)}>
          <button type="submit" className="min-h-11 rounded-lg px-2 text-xs font-medium text-accent hover:bg-accent-soft lg:min-h-8">
            Move to today
          </button>
        </form>
      )}
      {!carried && !done && (task.is_focus || canPin) && (
        <form action={setFocus.bind(null, task.id, !task.is_focus)}>
          <button type="submit" className={iconBtn} aria-label={task.is_focus ? "Unpin from the 3 that matter" : "Pin to the 3 that matter"} title={task.is_focus ? "Unpin" : "Pin to the 3 that matter"}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill={task.is_focus ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden className={task.is_focus ? "text-accent" : ""}>
              <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
            </svg>
          </button>
        </form>
      )}
      <form action={deleteTask.bind(null, task.id)}>
        <button type="submit" className={iconBtn} aria-label={`Delete: ${task.title}`} title="Delete">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M6 7h12M10 7V5h4v2m-6 0 .7 12h6.6L16 7" />
          </svg>
        </button>
      </form>
    </li>
  );
}
