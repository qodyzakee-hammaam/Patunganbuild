import { Suspense } from "react";
import { BillScreen } from "../../../../../components/bills/bill-screen";

export const metadata = { title: "Pelunasan" };

async function Settlement({ params }: PageProps<"/bills/[billId]/settle">) {
  const { billId } = await params;
  return <BillScreen billId={billId} settling />;
}

export default function SettlementPage(props: PageProps<"/bills/[billId]/settle">) {
  return <Suspense fallback={<p role="status">Memuat pelunasan…</p>}><Settlement {...props} /></Suspense>;
}
