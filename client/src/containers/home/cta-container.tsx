import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const CTAContainer = () => {
  return (
    <section className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-muted px-6 py-16 text-center lg:px-16 lg:py-24">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent" />
          <div className="relative z-10 space-y-6">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
              Ready to transform your scheduling?
            </h2>
            <p className="mx-auto max-w-lg text-base text-muted-foreground lg:text-lg">
              Join 2,000+ businesses that trust Clockee. Start your free trial today.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link to={PUBLIC_ROUTES.SIGN_UP}>
                <Button size="lg" className="rounded-full">
                  Start Free Trial
                  <ArrowRight className="ml-1 size-4" />
                </Button>
              </Link>
              <Button variant="outline" size="lg" className="rounded-full">
                Talk to Sales
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              No credit card required &middot; 14-day free trial &middot; Cancel anytime
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
