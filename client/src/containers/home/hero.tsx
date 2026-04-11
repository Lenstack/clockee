/**
 * Home Hero Container
 *
 * Phase 3/8: Hero section for landing page
 * Placeholder implementation
 */

import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router";

/**
 * Home hero section component
 *
 * @returns Hero section JSX
 */
export function HomeHero() {
  const navigate = useNavigate();

  return (
    <section className="py-20 md:py-32">
      <div className="container mx-auto px-4 text-center">
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
          Automate Your Bookings with AI
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
          Our AI agents work across your favorite social media platforms to
          manage your appointments, so you can focus on what matters.
        </p>
        <div className="mt-10 flex gap-4 justify-center">
          <Button size="lg" onClick={() => navigate("/auth/sign-in")}>
            Get Started
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => navigate("/#features")}
          >
            Learn More
          </Button>
        </div>
      </div>
    </section>
  );
}
