import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PLANS } from "@/constants/plans";
import { ArrowLeft, Check } from "lucide-react";
import { useNavigate } from "react-router";

export const SubscribePage = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-start">
        <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
          Go back
        </Button>
      </div>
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
    </div>
  );
};
