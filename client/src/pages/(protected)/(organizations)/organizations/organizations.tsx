import {
  useOrganizations,
  useSwitchOrganization,
} from "@/hooks/use-organizations";
import type { dto } from "@/generated/client";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BadgeCheck } from "lucide-react";

export const OrganizationsPage = () => {
  const { data, isLoading, isError } = useOrganizations();
  const { mutate: switchOrganization } = useSwitchOrganization();

  if (isLoading) return <div>Loading...</div>;
  if (isError) return <div>Something went wrong.</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 px-4 py-16">
      <section className="flex justify-between items-center gap-4">
        <div>
          <div className="text-xl font-bold">
            <h1>Your Organizations</h1>
          </div>
          <p className="text-sm">
            Select an organization to manage its details.
          </p>
        </div>
        <div>
          <Button>New Organization</Button>
        </div>
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {data?.organizations.map((org: dto.OrganizationItem) => (
          <Card
            key={org.id}
            onClick={() => switchOrganization(org.id)}
            className="cursor-pointer hover:bg-accent"
          >
            <CardHeader>
              <CardTitle>{org.name}</CardTitle>
              <CardDescription>{org.slug}</CardDescription>
            </CardHeader>
            <CardFooter>
              <Badge
                variant={org.onboarding_completed ? "default" : "secondary"}
              >
                <BadgeCheck data-icon="inline-start" />
                {org.onboarding_completed ? "Completed" : "Incomplete"}
              </Badge>
            </CardFooter>
          </Card>
        ))}
      </section>
    </div>
  );
};
