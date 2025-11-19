import Header from "@/components/header";

export default function Organizations() {
  const navItems = [
    { label: "Organizations", href: "/orgs" },
    { label: "Account", href: "/account" },
  ];

  return (
    <div>
      <Header navItems={navItems} isSupport />
      <div>Organizations</div>
    </div>
  );
}
