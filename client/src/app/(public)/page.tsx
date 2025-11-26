import { AppBanner } from "@/components/app-banner";
import { AppFooter } from "@/components/app-footer";
import AppHeader from "@/components/app-header";
import { HomeHero } from "@/components/home-hero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PUBLIC_ROUTES } from "@/constants/routes";
import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  const navItemsHeader = [
    { label: "Use cases", href: "#" },
    { label: "Solution", href: "#" },
    { label: "Features", href: "#" },
    { label: "Pricing", href: "#" },
  ];

  const navItemsFooter = [
    {
      group: "Company",
      items: [
        { href: "#", title: "About" },
        { href: "#", title: "Contact" },
        { href: "#", title: "Blog" },
      ],
    },
    {
      group: "Resources",
      items: [
        { href: "#", title: "Documentation" },
        { href: "#", title: "Support" },
        { href: "#", title: "Blog" },
      ],
    },
    {
      group: "Legal",
      items: [
        { href: "#", title: "Terms of Service" },
        { href: "#", title: "Privacy Policy" },
        { href: "#", title: "Cookie Policy" },
      ],
    },
  ];

  return (
    <div>
      <AppBanner />
      <AppHeader navItems={navItemsHeader} />
      <main>
        <HomeHero />
        <section></section>
        <section></section>
        <section></section>
      </main>
      <AppFooter navItems={navItemsFooter} />
    </div>
  );
}
