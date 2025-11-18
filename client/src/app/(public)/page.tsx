import Header from "@/components/header";

export default function Home() {
  const navItems = [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ];

  return (
    <div>
      <Header navItems={navItems} />
    </div>
  );
}
