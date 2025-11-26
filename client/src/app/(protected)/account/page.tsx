import Header from "@/components/app-header";

export default async function Account() {
  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <Header navItems={navItems} />
    </div>
  );
}
