/**
 * Settings Page - Organization Settings
 *
 * Phase 4 Task P4-T01: Migrate settings pages
 * Migrated from: /old/src/pages/(protected)/(settings)/settings.tsx
 */

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleAlert } from "lucide-react";
// TODO: Implement useSession hook - currently stubbed
// import { useSession } from "@/hooks/use-session";
// import { useDeleteOrganization, useGetOrganization } from "@/hooks/use-organizations";
// TODO: Import types from generated client once available
// import type { dto, entities } from "@/generated/client";
import { useState } from "react";

// TODO: Replace with real hooks when backend is ready
const useMockSession = () => ({
  currentOrganizationId: "org-123",
});

const useMockOrganization = (orgId: string) => ({
  data: {
    name: "Acme Corp",
    slug: "acme-corp",
    logo_url: null,
  },
  isLoading: false,
  error: null,
});

const useMockDeleteOrganization = () => ({
  mutate: (orgId: string) => {
    console.log("TODO: Delete organization", orgId);
  },
});

export const SettingsPage = () => {
  // TODO: Replace with real hooks
  const { currentOrganizationId } = useMockSession();
  if (!currentOrganizationId) return null;

  // TODO: Replace with real hooks
  const {
    data: organization,
    isLoading,
    error,
  } = useMockOrganization(currentOrganizationId);
  const { mutate: deleteOrganization } = useMockDeleteOrganization();

  const renderOrganizationForm = (org: {
    name: string;
    slug: string;
    logo_url: string | null;
  }) => (
    <Card className="shadow-none">
      <CardContent>
        <FieldSet>
          <FieldLegend>Organization Information</FieldLegend>
          <FieldDescription>
            Fill in your organization information.
          </FieldDescription>

          <FieldGroup>
            <Separator />

            <Field>
              <FieldContent>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <FieldDescription>
                  Provide your organization's name.
                </FieldDescription>
              </FieldContent>

              <div className="flex gap-2">
                <Input
                  id="name"
                  placeholder="acme's org"
                  defaultValue={org.name}
                />
                <Button variant="outline">Save</Button>
              </div>
            </Field>

            <Field>
              <FieldContent>
                <FieldLabel htmlFor="slug">Slug</FieldLabel>
                <FieldDescription>
                  Provide your organization's slug.
                </FieldDescription>
              </FieldContent>

              <div className="flex gap-2">
                <Input
                  id="slug"
                  placeholder="acme-org"
                  defaultValue={org.slug}
                />
                <Button variant="outline">Save</Button>
              </div>
            </Field>

            <Field>
              <FieldContent>
                <FieldLabel>Photo</FieldLabel>
                <FieldDescription>
                  Provide your organization's photo.
                </FieldDescription>
              </FieldContent>

              <div className="flex items-center gap-4">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={org.logo_url || undefined} />
                  <AvatarFallback>ORG</AvatarFallback>
                </Avatar>

                {/* TODO: Implement image upload when backend endpoint is ready */}
                <Button variant="outline" disabled>
                  Upload
                </Button>
              </div>
            </Field>
          </FieldGroup>
        </FieldSet>
      </CardContent>
    </Card>
  );

  const renderSkeleton = () => (
    <Card className="shadow-none">
      <CardContent className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );

  const renderError = () => (
    <Card className="shadow-none">
      <CardContent className="flex items-center gap-3 text-sm text-destructive">
        <CircleAlert className="h-4 w-4" />
        Failed to load organization
      </CardContent>
    </Card>
  );

  return (
    <div className="p-4 grid gap-4">
      {isLoading && renderSkeleton()}
      {error && renderError()}
      {organization && renderOrganizationForm(organization)}

      <Card className="shadow-none">
        <CardContent>
          <FieldSet>
            <FieldLegend>Danger Zone</FieldLegend>
            <FieldDescription>
              Be careful when deleting your organization. This action cannot be
              undone.
            </FieldDescription>

            <FieldGroup>
              <Separator />

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Delete Organization</FieldLabel>
                  <FieldDescription>
                    Permanently delete this organization.
                  </FieldDescription>
                </FieldContent>

                <Button
                  variant="destructive"
                  onClick={() => deleteOrganization(currentOrganizationId)}
                >
                  Delete
                </Button>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
