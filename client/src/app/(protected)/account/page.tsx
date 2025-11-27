import { AppHeader } from "@/components/app-header";

export default async function Account() {
  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <AppHeader navItems={navItems} />
    </div>
  );
}
