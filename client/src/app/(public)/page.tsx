import Header from "@/components/header";

export default function Home() {
  const navItems = [
    { label: "Home", href: "/" },
    { label: "Sign In", href: "/sign-in" },
  ];

  return (
    <div>
      <Header navItems={navItems} />
    </div>
  );
}
