"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Profile } from "../../domain/bill";
import { demoMessage, enterGoogleDemo } from "../../lib/demo/store";

export function GoogleCompletion({ profile, target }: { profile: Profile; target: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    enterGoogleDemo(profile).then(() => {
      if (active) router.replace(target);
    }).catch((failure) => {
      if (active) setError(demoMessage(failure));
    });
    return () => { active = false; };
  }, [profile, router, target]);

  return error ? (
    <div className="panel empty-state">
      <h1>Profil tidak bisa disimpan</h1>
      <p role="alert">{error}</p>
      <Link className="button button-outline" href={target}>Kembali</Link>
    </div>
  ) : <p role="status">Membuka Patungan…</p>;
}
