import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";

export default function CreateOrganizationPage() {
  const sidebarItems = [{ label: "Organizations", href: `/orgs` }];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="flex-1 p-4">
          <h1>Create Organization Page</h1>
        </main>
      </div>
    </div>
  );
}
