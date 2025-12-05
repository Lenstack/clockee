import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { OrgsList } from "@/containers/orgs-list";
import { useAuthServer } from "@/lib/auth";
import { Plus } from "lucide-react";
import Link from "next/link";

export default async function OrganizationsPage() {
  const auth = await useAuthServer();
  const { organizations } = await auth
    .getClient()
    .authentication.GetOrganizations();

  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <AppHeader navItems={navItems} />
      <div className="pt-32 p-4">
        {organizations && organizations.length > 0 ? (
          <div className="grid border *:p-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-4 md:not-nth-[3n]:border-r border-b">
              <div className="flex items-center justify-center h-full gap-2">
                <Link className="text-sm hover:underline" href={`/orgs/create`}>
                  <Button variant="ghost">
                    <Plus className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
            <OrgsList orgs={organizations} />
          </div>
        ) : (
          <div>No organizations found.</div>
        )}
      </div>
    </div>
  );
}
