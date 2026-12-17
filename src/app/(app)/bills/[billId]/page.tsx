import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BillDetailClient } from "../../../../components/bills/bill-detail-client";
import { EmptyState } from "../../../../components/bills/ui-feedback";
import { getMyBillDetailOrNull, getViewerProfile } from "../../../../server/queries/bills";

export const metadata = { title: "Detail tagihan" };

async function Detail({ params }: PageProps<"/bills/[billId]">) {
  const { billId } = await params;
  const profile = await getViewerProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect("/onboarding");

  const bill = await getMyBillDetailOrNull(billId);
  if (!bill) {
    return (
      <EmptyState title="Tagihan tidak tersedia">
        <p>Tagihan tidak ditemukan atau kamu belum bergabung sebagai anggota.</p>
        <Link className="button button-outline" href="/join">Masukkan kode undangan</Link>
      </EmptyState>
    );
  }

  return <BillDetailClient bill={bill} viewerId={profile.id} />;
}

export default function BillPage(props: PageProps<"/bills/[billId]">) {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat tagihan…</p>}>
      <Detail {...props} />
    </Suspense>
  );
}
