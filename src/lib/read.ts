// Reading from the database. supabase-js does not throw: a failed query comes back as `{ data: null, error }`, and a page that
// only looks at `data` shows an empty screen, as if nothing had ever been written.

type Result<T> = { data: T; error: { message: string } | null };

/** The rows of a query, or a thrown error that reaches the error page. */
export async function read<T>(query: PromiseLike<Result<T>>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`Could not read: ${error.message}`);
  return data;
}

/**
 * Every row, page by page: PostgREST cuts one answer off at its `max_rows` (1000) without saying so. `page` must order by
 * something unique, or rows can repeat or go missing between pages. It reads until a page is empty, so it also works when
 * the server's limit is lower than PAGE.
 */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<Result<T[] | null>>): Promise<T[]> {
  const PAGE = 1000;
  const all: T[] = [];
  for (;;) {
    const rows = (await read(page(all.length, all.length + PAGE - 1))) ?? [];
    if (rows.length === 0) return all;
    all.push(...rows);
  }
}
