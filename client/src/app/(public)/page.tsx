import { AppBanner } from "@/components/app-banner";
import { AppFooter } from "@/components/app-footer";
import { HomeHero } from "@/components/home-hero";
import { HomeUseCases } from "@/components/home-usecases";
import { HomeSolution } from "@/components/home-solution";
import { HomeFeatures } from "@/components/home-features";
import { HomePricing } from "@/components/home-pricing";
import { HomeHeader } from "@/components/home-header";
import { HomeLogoCloud } from "@/components/home-logo-cloud";
import { isAuthenticatedAction } from "@/actions/auth-actions";

export default async function HomePage() {
  const isAuthenticated = await isAuthenticatedAction();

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
      <HomeHeader navItems={navItemsHeader} isAuthenticated={isAuthenticated} />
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
}
