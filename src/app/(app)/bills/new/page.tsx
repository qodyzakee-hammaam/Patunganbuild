import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NewBillForm } from "../../../../components/bills/new-bill-form";
import { getViewerProfile } from "../../../../server/queries/bills";

export const metadata = { title: "Buat tagihan" };

async function NewBillContent() {
  await io();
  const profile = await getViewerProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect("/onboarding");
  const today = new Date().toISOString().slice(0, 10);
  return <NewBillForm defaultDate={today} />;
}

export default function NewBillPage() {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat formulir…</p>}>
      <NewBillContent />
    </Suspense>
  );
}
