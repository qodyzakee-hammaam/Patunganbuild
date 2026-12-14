import { Suspense } from "react";
import { Brand } from "../../components/ui/brand";
import { WorkspaceNavClient } from "../../components/bills/workspace-nav";
import { getViewerProfile } from "../../server/queries/bills";
import "./workspace.css";

async function WorkspaceNavServer() {
  const profile = await getViewerProfile();
  return <WorkspaceNavClient profileName={profile?.name ?? null} />;
}

export default function WorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <header className="workspace-header">
        <div className="container workspace-nav">
          <Brand />
          <Suspense fallback={<WorkspaceNavClient profileName={null} />}>
            <WorkspaceNavServer />
          </Suspense>
        </div>
      </header>
      <main id="konten" className="container workspace" tabIndex={-1}>{children}</main>
    </>
  );
}
