import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingForm } from "../../../components/bills/onboarding-form";
import { afterSignIn, inviteQuery, normalizeInviteCode } from "../../../lib/auth/navigation";
import { getViewerProfile } from "../../../server/queries/bills";

export const metadata = { title: "Lengkapi nama" };

type OnboardingPageProps = {
  searchParams: Promise<{ undangan?: string | string[] }>;
};

async function OnboardingContent({ searchParams }: OnboardingPageProps) {
  const invite = normalizeInviteCode((await searchParams).undangan);
  const profile = await getViewerProfile();
  if (!profile) redirect(`/login${inviteQuery(invite)}`);
  if (profile.onboarded) redirect(afterSignIn(invite));

  return (
    <OnboardingForm
      initialName={profile.name}
      email={profile.email}
      avatarColor={profile.avatarColor}
      inviteCode={invite}
    />
  );
}

export default function OnboardingPage(props: OnboardingPageProps) {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat profil…</p>}>
      <OnboardingContent {...props} />
    </Suspense>
  );
}
