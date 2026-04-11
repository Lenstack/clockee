/**
 * Home Page (Public)
 *
 * Phase 8: Public landing page
 * Composes home containers for the landing experience
 *
 * TODO: Add dynamic content from CMS
 * TODO: A/B test hero variations
 */

import { HomeHero } from "@/containers/home/hero";
import { HomeFeatures } from "@/containers/home/features";
import { HomePricing } from "@/containers/home/pricing";
import { HomeSolution } from "@/containers/home/solution";
import { HomeHeader } from "@/containers/home/header";
import { LogoCloud } from "@/containers/home/logo-cloud";

/**
 * Public home page component
 *
 * Landing page with:
 * - Header with navigation
 * - Hero section
 * - Features showcase
 * - Solution overview
 * - Pricing tiers
 * - Logo cloud (social proof)
 *
 * @returns Home page JSX
 */
export default function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <HomeHeader />
      <main>
        <HomeHero />
        <LogoCloud />
        <HomeFeatures />
        <HomeSolution />
        <HomePricing />
      </main>
      <footer className="border-t py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-muted-foreground text-sm">
              © {new Date().getFullYear()} Clockee. All rights reserved.
            </p>
            <div className="flex gap-6">
              <a
                href="#"
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                Privacy
              </a>
              <a
                href="#"
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                Terms
              </a>
              <a
                href="#"
                className="text-muted-foreground hover:text-foreground text-sm"
              >
                Contact
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
