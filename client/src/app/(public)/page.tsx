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
  const navItems = [
    { label: "Use cases", href: "#" },
    { label: "Solution", href: "#" },
    { label: "Features", href: "#" },
    { label: "Pricing", href: "#" },
  ];
  //background blur
  return (
    <div>
      <AppBanner />
      <AppHeader navItems={navItems} />
      <main>
        <HomeHero />
        <section></section>
        <section></section>
        <section></section>
      </main>
      <AppFooter />
    </div>
  );
}
