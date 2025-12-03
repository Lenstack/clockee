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
      <div className="pt-32">
        {organizations && organizations.length > 0 ? (
          <div>
            {organizations.map((org) => (
              <div key={org.Id}>{org.Name}</div>
            ))}
          </div>
        ) : (
          <div>No organizations found.</div>
        )}
      </div>
    </div>
  );
}
