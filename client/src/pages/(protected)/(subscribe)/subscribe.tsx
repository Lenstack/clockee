import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { PLANS } from "@/constants/plans";
import { ArrowLeft, Check } from "lucide-react";
import { Link, useNavigate } from "react-router";

export const SubscribePage = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Choose organization plan</CardTitle>
          <CardDescription>
            Plan that fits your organization's needs.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-between">
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4" />
            Go back
          </Button>
          <Switch />
        </CardFooter>
      </Card>
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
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
