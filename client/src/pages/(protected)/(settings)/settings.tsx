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

export const SettingsPage = () => {
  return (
    <div className="p-4">
      <Card>
        <CardContent>
          <FieldSet>
            <FieldLegend>Organization Information</FieldLegend>
            <FieldDescription>
              Fill in your organization information.
            </FieldDescription>
            <FieldGroup>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <FieldDescription>
                    Provide your organization's name.
                  </FieldDescription>
                </FieldContent>
                <Input id="name" placeholder="acme's org" />
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="slug">Slug</FieldLabel>
                  <FieldDescription>
                    Provide your organization's slug.
                  </FieldDescription>
                </FieldContent>
                <Input id="slug" placeholder="acme-org" />
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="name">Photo</FieldLabel>
                  <FieldDescription>
                    Provide your organization's photo.
                  </FieldDescription>
                </FieldContent>
                <Avatar>
                  <AvatarImage src="https://github.com/shadcn.png" />
                  <AvatarFallback>CN</AvatarFallback>
                </Avatar>
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="color">Color</FieldLabel>
                  <FieldDescription>
                    Provide your organization's color.
                  </FieldDescription>
                </FieldContent>
                <Input id="color" placeholder="#000000" />
              </Field>
              <Field orientation="responsive">
                <Button type="submit">Submit</Button>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
