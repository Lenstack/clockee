import { AppHeader } from "@/components/app-header";

export default function Organizations() {
  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <AppHeader navItems={navItems} />
      <div>Organizations</div>
    </div>
  );
}
