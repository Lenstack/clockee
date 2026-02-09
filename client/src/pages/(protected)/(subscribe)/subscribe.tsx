import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PLANS } from "@/constants/plans";
import { Check } from "lucide-react";

export const SubscribePage = () => {
  return (
    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
      {PLANS.map((plan, index) => (
        <Card key={index}>
          <CardHeader>
            <CardTitle className="font-medium">{plan.name}</CardTitle>
            <span className="text-2xl font-semibold">${plan.price} / mo</span>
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
    </section>
  );
};
