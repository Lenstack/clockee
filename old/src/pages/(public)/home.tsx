import { AppBanner } from "@/components/app-banner";
import { AppFooter } from "@/components/app-footer";
import { HomeFeatures } from "@/containers/home/features";
import { HomeHeader } from "@/containers/home/header";
import { HomeHero } from "@/containers/home/hero";
import { HomeLogoCloud } from "@/containers/home/logo-cloud";
import { HomePricing } from "@/containers/home/pricing";
import { HomeSolution } from "@/containers/home/solution";
import { HomeUseCases } from "@/containers/home/usecases";
import { $isAuthenticated } from "@/stores/(auth)/auth";

export const HomePage = () => {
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
    <div className="min-h-screen w-full">
      <AppBanner />
      <HomeHeader
        navItems={navItemsHeader}
        isAuthenticated={$isAuthenticated.get()}
      />
      <main className="mx-auto max-w-7xl py-36">
        <HomeHero />
        <HomeLogoCloud />
        <HomeUseCases />
        <HomeSolution />
        <HomeFeatures />
        <HomePricing />
      </main>
      <AppFooter navItems={navItemsFooter} />
    </div>
  );
};
