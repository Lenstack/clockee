import { CustomSheet } from "@/components/custom/sheet";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateOrganizationForm } from "@/forms/organizations/create-organization-form";
import {
  useOrganizations,
  useSwitchOrganization,
} from "@/hooks/use-organizations";
import { OrganizationsPageError } from "@/skeletons/organizations/error";
import { OrganizationsPageSkeleton } from "@/skeletons/organizations/organizations";
import { Award, Plus } from "lucide-react";

export const OrganizationsPage = () => {
  const { data, isLoading, isError } = useOrganizations();
  const { mutate: switchOrganization } = useSwitchOrganization();

  if (isLoading) {
    return <OrganizationsPageSkeleton />;
  }

  if (isError) {
    return <OrganizationsPageError />;
  }

  return (
    <div className="space-y-4 p-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        <CustomSheet
          title="Create Organization"
          description="Create a new organization to manage your projects and teams."
          trigger={
            <Card className="cursor-pointer hover:bg-secondary/30">
              <CardHeader className="flex flex-col">
                <CardTitle>Create Organization</CardTitle>
                <CardDescription>
                  Create a new organization to manage your projects and teams.
                </CardDescription>
              </CardHeader>
              <CardFooter className="border-t">
                <Badge variant="default">
                  <Plus data-icon="inline-start" />
                  Create new organization
                </Badge>
              </CardFooter>
            </Card>
          }
        >
          <CreateOrganizationForm />
        </CustomSheet>

        {data?.organizations.map((organization) => (
          <Card
            key={organization.id}
            onClick={() => switchOrganization(organization.id)}
            className="cursor-pointer hover:bg-secondary/30"
          >
            <CardHeader>
              <CardTitle>{organization.name}</CardTitle>
              <CardDescription>{organization.plan}</CardDescription>
            </CardHeader>
            <CardFooter className="border-t">
              <Badge variant="outline">
                <Award data-icon="inline-start" />
                {organization.onboarding_completed
                  ? "Configured"
                  : "Not configured"}
              </Badge>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
