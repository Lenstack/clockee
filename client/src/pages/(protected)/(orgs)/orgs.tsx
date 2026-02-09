import { AppHeader } from "@/components/app-header";
import { CustomSheet } from "@/components/custom-sheet";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { OrgsList } from "@/containers/orgs/list";
import { CreateOrganizationForm } from "@/forms/(orgs)/create";
import { type entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { Pen, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

export const OrganizationsPage = () => {
  const [organizations, setOrganizations] = useState<entities.Organization[]>(
    [],
  );

  const getOrganizations = async () => {
    const api = await createServerApi("private");
    try {
      const { organizations } = await api.authentication.GetOrganizations();
      setOrganizations(organizations);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      return [];
    }
  };

  useEffect(() => {
    getOrganizations();
  }, []);

  return (
    <div>
      <AppHeader />
      <div className="pt-32 p-4">
        {organizations && organizations.length > 0 ? (
          <div className="grid border *:p-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-4 md:not-nth-[3n]:border-r border-b">
              <div className="flex items-center justify-center h-full gap-2">
                <CustomSheet
                  title="Create an organization"
                  description="Create an organization to manage business operations and team collaboration."
                  trigger={
                    <Button>
                      <Plus className="h-4 w-4" />
                      Create Organization
                    </Button>
                  }
                >
                  <CreateOrganizationForm />
                </CustomSheet>
              </div>
            </div>
            <OrgsList orgs={organizations} />
          </div>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Pen />
              </EmptyMedia>
              <EmptyTitle>No Organizations Yet</EmptyTitle>
              <EmptyDescription>
                You haven&apos;t created any organizations yet. Get started by
                creating your first organization.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex gap-2">
                <Link className="text-sm hover:underline" to={`/orgs/create`}>
                  <Button>
                    <Plus className="h-4 w-4" />
                    Create Organization
                  </Button>
                </Link>
              </div>
            </EmptyContent>
          </Empty>
        )}
      </div>
    </div>
  );
};
