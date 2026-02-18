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

export const BrandingPage = () => {
  return (
    <div className="p-4 grid grid-cols-1 gap-2">
      <Card>
        <CardContent>
          <FieldSet>
            <FieldLegend>Branding Page</FieldLegend>
            <FieldDescription>
              Manage your organization's branding information.
            </FieldDescription>
            <FieldGroup>
              <Separator />
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <FieldDescription>
                    Provide your organization's name.
                  </FieldDescription>
                </FieldContent>
                <Input id="name" placeholder="acme's org" />
              </Field>
              <Separator />
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="slug">Slug</FieldLabel>
                  <FieldDescription>
                    Provide your organization's slug.
                  </FieldDescription>
                </FieldContent>
                <Input id="slug" placeholder="acme-org" />
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
