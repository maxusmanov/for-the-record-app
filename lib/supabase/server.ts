import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

// Supabase client for server code (route handlers, server components, server actions).
// Create a new one per request — don't share it between requests.
export async function createClient() {
  // Supabase checks if the login has expired with Date.now(). Next.js won't
  // allow that while it prerenders a page ahead of time, so wait for the
  // real request first (see "Random values and timestamps" in the Next docs).
  await connection();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server components can't set cookies. Safe to ignore because
            // proxy.ts refreshes the session cookies on every request.
          }
        },
      },
    },
  );
}
