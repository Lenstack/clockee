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
import { useSession } from "@/contexts/session-context";
import { useGetOrganization } from "@/hooks/use-organizations";

export const SettingsPage = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const {
    data: resOrganization,
    isLoading: isLoadingOrganization,
    error: errorOrganization,
  } = useGetOrganization(currentOrganizationId);

  return (
    <div className="p-4 grid grid-cols-1 gap-2">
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
                <div className="flex items-center justify-between gap-2">
                  <Input
                    id="name"
                    placeholder="acme's org"
                    defaultValue={resOrganization?.Name}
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
                <div className="flex items-center justify-between gap-2">
                  <Input
                    id="slug"
                    placeholder="acme-org"
                    defaultValue={resOrganization?.Slug}
                  />
                  <Button variant="outline">Save</Button>
                </div>
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="name">Photo</FieldLabel>
                  <FieldDescription>
                    Provide your organization's photo.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center justify-between gap-2">
                  <Avatar size="lg">
                    <AvatarImage
                      src={
                        resOrganization?.Image ??
                        "https://github.com/shadcn.png"
                      }
                      alt="@shadcn"
                    />
                    <AvatarFallback>CN</AvatarFallback>
                  </Avatar>
                  <Button variant="outline">Save</Button>
                </div>
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="color">Color</FieldLabel>
                  <FieldDescription>
                    Provide your organization's color.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center justify-between gap-2">
                  <Input id="color" placeholder="#000000" />
                  <Button variant="outline">Save</Button>
                </div>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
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
                  <FieldLabel htmlFor="name">Delete Organization</FieldLabel>
                  <FieldDescription>
                    Are you sure you want to delete your organization?
                  </FieldDescription>
                </FieldContent>
                <Button variant="destructive">Delete</Button>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
