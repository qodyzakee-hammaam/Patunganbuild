import { Suspense } from "react";
import { WorkspaceNavClient } from "../../components/bills/workspace-nav";
import { Brand } from "../../components/ui/brand";
import { getMyNotifications, getViewerProfile } from "../../server/queries/bills";
import "./workspace.css";

async function WorkspaceNavServer() {
  const profile = await getViewerProfile();
  const notifications = profile ? await getMyNotifications() : [];
  return (
    <WorkspaceNavClient
      userId={profile?.id ?? null}
      profileName={profile?.name ?? null}
      avatarColor={profile?.avatarColor}
      notifications={notifications}
    />
  );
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
