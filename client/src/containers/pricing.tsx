import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Check } from "lucide-react";
import { PLANS } from "@/constants/plans";

interface PricingProps {}

export const Pricing = ({}: PricingProps) => {
  return (
    <section className="py-14">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mt-8 grid gap-1.5 md:mt-20 md:grid-cols-3">
          {PLANS.map((plan, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle className="font-medium">{plan.name}</CardTitle>
                <span className="my-3 block text-2xl font-semibold">
                  ${plan.price} / mo
                </span>
                <CardDescription className="text-sm">
                  {plan.seats} Per Organization
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <hr className="border-dashed" />
                <ul className="list-outside space-y-3 text-sm">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <Check className="size-3" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
