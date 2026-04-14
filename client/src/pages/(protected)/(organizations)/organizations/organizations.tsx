import { useOrganizations } from "@/hooks/use-organizations";
import type { dto } from "@/generated/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const OrganizationsPage = () => {
  const { data, isLoading, isError } = useOrganizations();

  if (isLoading) return <div>Loading...</div>;
  if (isError) return <div>Something went wrong.</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <section>
        <Card>
          <CardHeader>
            <CardTitle>Your Organizations</CardTitle>
          </CardHeader>
          <CardContent>
            Select an organization to manage its details.
          </CardContent>
        </Card>
      </section>
      <section className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {data?.organizations.map((org: dto.OrganizationItem) => (
          <Card key={org.id}>
            <CardHeader>
              <CardTitle>{org.name}</CardTitle>
              <CardDescription>{org.slug}</CardDescription>
            </CardHeader>
            <CardContent></CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
};
