import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { InvitationClient } from "../../../../components/bills/join-client";
import { EmptyState } from "../../../../components/bills/ui-feedback";
import { inviteQuery, normalizeInviteCode } from "../../../../lib/auth/navigation";
import { getMyInvitationPreview, getViewerProfile } from "../../../../server/queries/bills";

export const metadata = { title: "Undangan tagihan" };

async function Invite({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const normalized = normalizeInviteCode(code);
  if (!normalized) notFound();

  const profile = await getViewerProfile();
  if (!profile) redirect(`/login${inviteQuery(normalized)}`);
  if (!profile.onboarded) redirect(`/onboarding${inviteQuery(normalized)}`);

  const preview = await getMyInvitationPreview(normalized);
  if (!preview) {
    return (
      <EmptyState title="Undangan tidak ditemukan">
        <p>Periksa kembali kode undangan dari Host lalu coba lagi.</p>
        <Link className="button button-outline" href="/join">Masukkan kode lain</Link>
      </EmptyState>
    );
  }

  return <InvitationClient preview={preview} userName={profile.name} code={normalized} />;
}

export default function InvitationPage(props: PageProps<"/join/[code]">) {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat undangan…</p>}>
      <Invite {...props} />
    </Suspense>
  );
}
