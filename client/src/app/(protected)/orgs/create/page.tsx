import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { Card, CardContent } from "@/components/ui/card";
import { CreateOrganizationForm } from "@/forms/organizations/create";
import { Building } from "lucide-react";

export default function CreateOrganizationPage() {
  const sidebarItems = [
    {
      label: "Organizations",
      href: `/orgs`,
      icon: <Building className="w-5 h-5" />,
    },
  ];
  return (
    <div className="h-screen flex flex-col">
      <AppHeader />
      <main className="flex flex-1 flex-col md:flex-row">
        <AppSidebar sidebarItems={sidebarItems} />
        <main className="flex-1 p-4 pt-32 max-w-6xl mx-auto">
          <Card>
            <CardContent>
              <CreateOrganizationForm />
            </CardContent>
          </Card>
        </main>
      </main>
    </div>
  );
}
