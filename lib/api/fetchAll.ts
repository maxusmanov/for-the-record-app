// Supabase sends at most 1000 rows per request, so a plain select can quietly
// cut a long list short. This asks for one page after another until a page
// comes back short. Give it a function that builds the query for a range.
// The query must have a stable order (e.g. a date, then the id).
const PAGE = 1000;
// safety stop, so a bug can't loop forever
const MAX_PAGES = 100;

type Page<T> = PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>;

export async function fetchAll<T>(page: (from: number, to: number) => Page<T>) {
  const rows: T[] = [];
  for (let i = 0; i < MAX_PAGES; i++) {
    const { data, error } = await page(i * PAGE, (i + 1) * PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}
