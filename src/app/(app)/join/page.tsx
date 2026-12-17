import { redirect } from "next/navigation";
import { Suspense } from "react";
import { JoinCodeForm } from "../../../components/bills/join-client";
import { getViewerProfile } from "../../../server/queries/bills";

export const metadata = { title: "Gabung tagihan" };

async function JoinContent() {
  const profile = await getViewerProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect("/onboarding");
  return <JoinCodeForm />;
}

export default function JoinPage() {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat formulir…</p>}>
      <JoinContent />
    </Suspense>
  );
}
