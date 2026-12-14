import Link from "next/link";
import { Brand } from "../../components/ui/brand";
import { Icon } from "../../components/ui/icon";
import "../(app)/workspace.css";
import "./auth.css";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="auth-header">
        <div className="container auth-nav">
          <Brand />
          <Link className="auth-back" href="/">
            <Icon name="back" size={16} />
            <span>
              Kembali<span className="auth-back-long"> ke beranda</span>
            </span>
          </Link>
        </div>
      </header>
      <main id="konten" className="container auth-workspace" tabIndex={-1}>{children}</main>
    </>
  );
}
