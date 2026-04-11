/**
 * Features Container
 *
 * Phase 3: Migrated from old/src/containers/home/features.tsx
 * Landing page features section
 *
 * TODO: Update with real data and tracking
 */

import { Shield, Users, Calendar, Bot } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  {
    icon: Bot,
    title: "AI-Powered Scheduling",
    description:
      "Our AI agents automatically manage your appointments across all social media platforms.",
    stat: "100%",
  },
  {
    icon: Shield,
    title: "Secure by default",
    description:
      "Enterprise-grade security with end-to-end encryption for all conversations.",
  },
  {
    icon: Users,
    title: "Multi-platform Support",
    description:
      "Connect with customers on Instagram, Facebook, WhatsApp, and more.",
  },
  {
    icon: Calendar,
    title: "Smart Calendar",
    description:
      "Automated scheduling with timezone detection and conflict resolution.",
  },
];

/**
 * Features container component
 *
 * Displays key features of the platform
 */
export const FeaturesContainer = () => {
  return (
    <section className="bg-gray-50 py-16 md:py-32 dark:bg-transparent">
      <div className="text-center py-16">
        <h2 className="text-balance text-4xl font-semibold lg:text-5xl">
          Automate Your Bookings with AI
        </h2>
        <p className="mt-4 text-muted-foreground">
          Our AI agents work across your favorite social media platforms to
          manage your appointments, so you can focus on what matters.
        </p>
      </div>
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature, index) => (
            <Card key={index} className="overflow-hidden">
              <CardContent className="pt-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {feature.description}
                </p>
                {feature.stat && (
                  <div className="mt-4 text-3xl font-semibold text-primary">
                    {feature.stat}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
