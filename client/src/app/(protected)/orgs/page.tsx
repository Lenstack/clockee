import { AppHeader } from "@/components/app-header";
import { useAuthServer } from "@/lib/auth";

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
