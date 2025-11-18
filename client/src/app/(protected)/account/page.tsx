import Header from "@/components/header";

export default async function Account() {
  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <Header navItems={navItems} isSupport />
    </div>
  );
}
