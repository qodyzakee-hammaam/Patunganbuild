import { Brand } from "../../components/ui/brand";
import { WorkspaceNav } from "../../components/bills/workspace";
import "./workspace.css";

export default function WorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="workspace-header">
        <div className="container workspace-nav"><Brand /><WorkspaceNav /></div>
      </header>
      <main id="konten" className="container workspace" tabIndex={-1}>{children}</main>
    </>
  );
}
