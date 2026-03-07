import { $pricing } from "@/stores/(pricing)/pricing.store";
import { useStore } from "@nanostores/react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { BadgeCheck, Check } from "lucide-react";
import { PLANS } from "@/constants/plans";
import { Button } from "./ui/button";
import { useSession } from "@/contexts/session-context";

export const AppPricing = () => {
  const isPricingYearly = useStore($pricing);
  const { session } = useSession();
  console.log(session);
  return (
    <div className="flex flex-col gap-8">
      <section className="flex justify-center items-center">
        <ToggleGroup variant="outline" type="single" defaultValue="monthly">
          <ToggleGroupItem
            value="monthly"
            aria-label="Toggle monthly"
            onClick={() => $pricing.set(!isPricingYearly)}
          >
            Monthly
          </ToggleGroupItem>
          <ToggleGroupItem
            value="yearly"
            aria-label="Toggle yearly"
            onClick={() => $pricing.set(isPricingYearly)}
          >
            Yearly
            <Badge className="bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
              <BadgeCheck data-icon="inline-start" />
              Save 10%
            </Badge>
          </ToggleGroupItem>
        </ToggleGroup>
      </section>
      <section className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-border">
          {PLANS.map((plan) => (
            <div
              className={`relative flex flex-col p-4 ${plan.popular ? "bg-cyan-400/2" : ""}`}
              key={plan.id}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-semibold text-foreground">
                    {plan.name}
                  </h3>
                  {plan.popular && (
                    <Badge
                      variant="outline"
                      className="text-cyan-400 border-cyan-400/50"
                    >
                      Most Popular
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-sm min-h-10">
                  {plan.description}
                </p>
              </div>
              <div className="flex flex-col gap-6 flex-1">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-foreground">
                      {plan.price}
                    </span>
                  </div>
                </div>

                <Button variant="outline" className="w-full">
                  Get Started
                </Button>

                <div className="space-y-3">
                  <ul className="space-y-2.5">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                        <span className="text-sm text-muted-foreground">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
