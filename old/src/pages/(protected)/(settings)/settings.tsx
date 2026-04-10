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
import { useSession } from "@/hooks/use-session";
import type { dto, entities } from "@/generated/client";
import {
  useDeleteOrganization,
  useGetOrganization,
} from "@/hooks/use-organizations";

export const SettingsPage = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const {
    data: organization,
    isLoading,
    error,
  } = useGetOrganization(currentOrganizationId);

  const { mutate: deleteOrganization } = useDeleteOrganization();

  const renderOrganizationForm = (org: dto.OrganizationResponse) => (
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
