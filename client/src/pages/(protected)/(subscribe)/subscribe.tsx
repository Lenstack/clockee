import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PLANS } from "@/constants/plans";
import {
  ArrowLeft,
  Calendar,
  Check,
  HandCoins,
  PartyPopper,
} from "lucide-react";
import { Link, useNavigate } from "react-router";

export const SubscribePage = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <section>
        <ToggleGroup type="single" defaultValue="monthly" variant="outline">
          <ToggleGroupItem value="#" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </ToggleGroupItem>
          <ToggleGroupItem value="monthly" aria-label="Monthly">
            <Calendar className="w-4 h-4" />
            Monthly
          </ToggleGroupItem>
          <ToggleGroupItem value="yearly" aria-label="Yearly">
            <PartyPopper className="w-4 h-4" />
            Yearly
            <Badge variant="default">
              <HandCoins data-icon="inline-start" />
              Save 10%
            </Badge>
          </ToggleGroupItem>
        </ToggleGroup>
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
        {PLANS.map((plan) => (
          <Card key={plan.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-medium">{plan.name}</CardTitle>
                <Badge
                  variant={plan.popular ? "default" : "secondary"}
                  className="font-medium"
                >
                  {plan.popular ? "Popular" : "Current plan"}
                </Badge>
              </div>
              <CardDescription className="text-2xl font-semibold">
                ${plan.price} / mo
              </CardDescription>
              <CardDescription className="text-sm">
                {plan.seats} Members Per Organization
              </CardDescription>
              <CardDescription className="text-sm">
                {plan.credits} Credits
              </CardDescription>
              <Button variant="outline" size="sm" asChild className="w-full">
                <Link to={"#"}>Get Started</Link>
              </Button>
            </CardHeader>
            <Separator />
            <CardContent className="space-y-4">
              <ul className="list-outside space-y-4 text-sm">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <Check className="w-3 h-3" />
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
