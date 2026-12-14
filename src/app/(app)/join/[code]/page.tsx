import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Invitation } from "../../../../components/bills/workspace";
import { normalizeInviteCode } from "../../../../lib/auth/navigation";

export const metadata = { title: "Undangan tagihan" };

async function Invite({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const normalized = normalizeInviteCode(code);
  if (!normalized) notFound();
  return <Invitation code={normalized} />;
}

export default function InvitationPage(props: PageProps<"/join/[code]">) {
  return <Suspense fallback={<p role="status">Memuat undangan…</p>}><Invite {...props} /></Suspense>;
}
