import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BillsLiveSync } from "../../../components/bills/bills-live-sync";
import { Icon } from "../../../components/ui/icon";
import { billDate, paymentLabels, rupiah } from "../../../domain/bill";
import { getMyBills, getViewerProfile } from "../../../server/queries/bills";

export const metadata = { title: "Tagihan saya" };

async function BillsContent() {
  const profile = await getViewerProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded) redirect("/onboarding");

  const bills = await getMyBills();

  return (
    <>
      <BillsLiveSync userId={profile.id} />
      <div className="page-heading page-heading-actions">
        <div>
          <h1>Tagihan saya</h1>
          <p>Buat tagihan baru atau lanjutkan pembagian yang sedang berjalan.</p>
        </div>
        <Link className="button button-primary" href="/bills/new"><Icon name="plus" /> Buat tagihan</Link>
      </div>
      {bills.length ? (
        <ul className="bill-cards" role="list">
          {bills.map((bill) => (
            <li key={bill.id}>
              <Link className="panel bill-card" href={`/bills/${bill.id}`}>
                <div className="bill-card-top">
                  <span className="icon-tile"><Icon name="receipt" size={23} /></span>
                  <span className="badge">{bill.role === "HOST" ? "Host" : "Peserta"}</span>
                </div>
                <h2>{bill.title}</h2>
                <p>{billDate(bill.date)} · {bill.memberCount} anggota</p>
                <div className="bill-card-bottom">
                  <div>
                    <small>{bill.role === "HOST" ? "Total tagihan" : "Bagian saya"}</small>
                    <strong>{rupiah(bill.role === "HOST" ? bill.total : bill.myTotal)}</strong>
                  </div>
                  <span className="bill-card-arrow"><Icon name="diagonal" size={19} /></span>
                </div>
                {bill.role === "PESERTA" && (
                  <span className={`badge badge-${bill.status.toLowerCase()}`}>{paymentLabels[bill.status]}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel empty-state">
          <h2>Belum ada tagihan</h2>
          <p>Buat tagihan sebagai Host atau gabung lewat undangan.</p>
          <Link className="button button-outline" href="/join">Gabung tagihan <Icon name="arrow" size={17} /></Link>
        </div>
      )}
    </>
  );
}

export default function BillsPage() {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat tagihan…</p>}>
      <BillsContent />
    </Suspense>
  );
}
