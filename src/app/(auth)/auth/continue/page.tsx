import { redirect } from "next/navigation";
import { Suspense } from "react";
import { afterSignIn, inviteQuery, normalizeInviteCode } from "../../../../lib/auth/navigation";
import { getViewerProfile } from "../../../../server/queries/bills";

async function Complete({ searchParams }: PageProps<"/auth/continue">) {
  const invite = normalizeInviteCode((await searchParams).undangan);
  const profile = await getViewerProfile();
  if (!profile) {
    const query = inviteQuery(invite);
    redirect(`/login${query}${query ? "&" : "?"}google=failed`);
  }
  if (!profile.onboarded) {
    redirect(`/onboarding${inviteQuery(invite)}`);
  }
  redirect(afterSignIn(invite));
  return null;
}

export default function ContinuePage(props: PageProps<"/auth/continue">) {
  return <Suspense fallback={<p role="status">Memeriksa akun…</p>}><Complete {...props} /></Suspense>;
}
