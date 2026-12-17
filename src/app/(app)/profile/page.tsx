import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileScreen } from "../../../components/bills/profile-screen";
import { getMyProfileWithStats } from "../../../server/queries/bills";

export const metadata = { title: "Profil saya" };

async function ProfileContent() {
  const data = await getMyProfileWithStats();
  if (!data) redirect("/login");
  return <ProfileScreen profile={data.profile} stats={data.stats} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="subtle" role="status">Memuat profil…</p>}>
      <ProfileContent />
    </Suspense>
  );
}
