import Header from "@/components/header";

export default function Organizations() {
  const navItems = [
    { label: "Home", href: "/" },
    { label: "Organizations", href: "/orgs" },
    { label: "Profile", href: "/profile" },
  ];

  return (
    <div>
      <Header navItems={navItems} />
      <div>Organizations</div>
    </div>
  );
}
