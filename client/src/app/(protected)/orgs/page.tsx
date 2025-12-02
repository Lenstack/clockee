import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/lib/auth";

export default async function OrganizationsPage() {
  const { apiClient } = await useAuth();
  const { organizations } = await apiClient.authentication.GetOrganizations();

  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <AppHeader navItems={navItems} />
      <div>Organizations</div>

      <pre className="pt-20">{JSON.stringify(organizations, null, 2)}</pre>
    </div>
  );
}
