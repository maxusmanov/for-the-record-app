// Supabase's answers when a table doesn't exist (yet), e.g. before a
// migration in supabase/migrations has been run.
export function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}
