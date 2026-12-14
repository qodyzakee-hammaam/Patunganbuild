import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GoogleCompletion } from "../../../../components/bills/google-completion";
import { afterSignIn, inviteQuery, normalizeInviteCode } from "../../../../lib/auth/navigation";
import { createAuthClient } from "../../../../lib/supabase/server";

async function Complete({ searchParams }: PageProps<"/auth/continue">) {
  const invite = normalizeInviteCode((await searchParams).undangan);
  await io();
  const supabase = await createAuthClient();
  const result = await supabase?.auth.getUser();
  const user = result?.data.user;
  if (!user || result.error) {
    const query = inviteQuery(invite);
    redirect(`/login${query}${query ? "&" : "?"}google=failed`);
  }

  const name = user.user_metadata.full_name ?? user.user_metadata.name;
  const profile = {
    id: user.id,
    name: (typeof name === "string" ? name.trim().slice(0, 40) : "") || "Pengguna Google",
  };
  return <GoogleCompletion profile={profile} target={afterSignIn(invite)} />;
}

export default function ContinuePage(props: PageProps<"/auth/continue">) {
  return <Suspense fallback={<p role="status">Memeriksa akun Google…</p>}><Complete {...props} /></Suspense>;
}
