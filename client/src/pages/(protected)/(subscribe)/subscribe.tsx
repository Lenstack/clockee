import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { PLANS } from "@/constants/plans";
import { Check } from "lucide-react";
import { Link, useNavigate } from "react-router";

export const SubscribePage = () => {
  const navigate = useNavigate();
  return (
    <div>
      <Item variant="outline" className="bg-card">
        <ItemContent>
          <ItemTitle>Choose organization plan</ItemTitle>
          <ItemDescription>
            Plan that fits your organization's needs.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch />
        </ItemActions>
      </Item>
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 pt-12">
        {PLANS.map((plan) => (
          <Card key={plan.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-medium">{plan.name}</CardTitle>
                <Badge variant="secondary" className="font-medium">
                  Current plan
                </Badge>
              </div>
              <CardDescription className="text-2xl font-semibold">
                ${plan.price} / mo
              </CardDescription>
              <CardDescription className="text-sm">
                {plan.seats} Per Organization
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
