import { Suspense } from "react";
import { BillScreen } from "../../../../components/bills/bill-screen";

export const metadata = { title: "Detail tagihan" };

async function Detail({ params }: PageProps<"/bills/[billId]">) {
  const { billId } = await params;
  return <BillScreen billId={billId} />;
}

export default function BillPage(props: PageProps<"/bills/[billId]">) {
  return <Suspense fallback={<p role="status">Memuat tagihan…</p>}><Detail {...props} /></Suspense>;
}
