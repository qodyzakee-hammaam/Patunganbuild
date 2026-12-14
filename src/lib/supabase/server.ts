import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createAuthClient({ write = false, secure = false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        if (!write) return;
        for (const { name, value, options } of values) {
          jar.set(name, value, options);
        }
      },
    },
  });
}
