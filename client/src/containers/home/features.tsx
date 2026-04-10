/**
 * Home Features Container
 * 
 * Phase 3/8: Features showcase for landing page
 * Simplified placeholder implementation
 */

import { Shield, Users, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  {
    icon: Zap,
    title: "AI-Powered Scheduling",
    description: "Our AI agents handle all your bookings automatically.",
  },
  {
    icon: Shield,
    title: "Secure by Default",
    description: "Enterprise-grade security built into every layer.",
  },
  {
    icon: Users,
    title: "Team Collaboration",
    description: "Work together seamlessly with your team.",
  },
];

/**
 * Home features section component
 * 
 * @returns Features section JSX
 */
export function HomeFeatures() {
  return (
    <section id="features" className="py-20 bg-muted/50">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold">
            Everything You Need
          </h2>
          <p className="mt-4 text-muted-foreground max-w-2xl mx-auto">
            Powerful features to help you manage your business efficiently.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {features.map((feature) => (
            <Card key={feature.title} className="border-0 shadow-lg">
              <CardContent className="pt-6">
                <feature.icon className="h-12 w-12 text-primary mb-4" />
                <h3 className="text-xl font-semibold mb-2">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
