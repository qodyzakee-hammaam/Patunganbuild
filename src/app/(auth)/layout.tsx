import { Brand } from "../../components/ui/brand";
import "../(app)/workspace.css";

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="workspace-header"><div className="container workspace-nav"><Brand /></div></header>
      <main id="konten" className="container workspace" tabIndex={-1}>{children}</main>
    </>
  );
}
