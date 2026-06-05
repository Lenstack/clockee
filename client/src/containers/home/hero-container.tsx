import { Link } from "react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const HeroContainer = () => {
  return (
    <section className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-12 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xl space-y-6">
          <Badge
            variant="outline"
            className="rounded-full border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary"
          >
            <Sparkles className="mr-1 size-3.5" />
            Now with AI Agents
          </Badge>

          <h1 className="text-4xl font-semibold tracking-tight text-foreground lg:text-5xl">
            Your business, scheduled. Your customers, delighted.
          </h1>

          <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
            Clockee brings together smart scheduling, AI-powered agents, and
            multi-channel messaging — so you can focus on what matters most.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Link to={PUBLIC_ROUTES.SIGN_UP}>
              <Button size="lg" className="rounded-full">
                Start Free Trial
                <ArrowRight className="ml-1 size-4" />
              </Button>
            </Link>
            <Link to="#how-it-works">
              <Button variant="outline" size="lg" className="rounded-full">
                See How It Works
              </Button>
            </Link>
          </div>

          <p className="text-sm text-muted-foreground">
            Free 14-day trial &middot; No credit card required &middot; Cancel anytime
          </p>
        </div>

        <div className="relative w-full max-w-lg lg:max-w-xl">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/20 via-primary/5 to-transparent p-8">
            <div className="absolute top-6 right-6 size-24 rounded-full bg-primary/10 blur-2xl" />
            <div className="absolute bottom-8 left-8 size-32 rounded-full bg-primary/5 blur-3xl" />
            <div className="relative z-10 space-y-4">
              <div className="h-3 w-32 rounded-full bg-primary/20" />
              <div className="h-3 w-48 rounded-full bg-primary/15" />
              <div className="h-3 w-40 rounded-full bg-primary/10" />
              <div className="mt-6 grid grid-cols-7 gap-2">
                {Array.from({ length: 35 }).map((_, i) => (
                  <div
                    key={i}
                    className={`aspect-square rounded-md ${
                      [3, 9, 14, 20, 27, 31].includes(i)
                        ? "bg-primary/30"
                        : "bg-primary/5"
                    }`}
                  />
                ))}
              </div>
              <div className="mt-4 flex gap-3">
                <div className="h-8 w-24 rounded-full bg-primary/20" />
                <div className="h-8 w-20 rounded-full bg-primary/10" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
