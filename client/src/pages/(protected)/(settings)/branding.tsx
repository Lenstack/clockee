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
import { Textarea } from "@/components/ui/textarea";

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
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="name">Logo</FieldLabel>
                  <FieldDescription>Upload your logo.</FieldDescription>
                </FieldContent>
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <FieldDescription>
                    Provide your business name.
                  </FieldDescription>
                </FieldContent>
                <Input id="slug" placeholder="acme" />
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <FieldDescription>
                    Provide your business description.
                  </FieldDescription>
                </FieldContent>
                <Textarea id="slug" placeholder="acme is awesome" />
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <FieldSet>
            <FieldLegend>Appearance</FieldLegend>
            <FieldDescription>
              Manage your organization's appearance settings.
            </FieldDescription>
            <FieldGroup>
              <Separator />
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="appearance">Brand Colors</FieldLabel>
                  <FieldDescription>
                    Provide your business brand colors.
                  </FieldDescription>
                </FieldContent>
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="appearance">Shape Of Button</FieldLabel>
                  <FieldDescription>
                    Provide your business button shape.
                  </FieldDescription>
                </FieldContent>
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="appearance">Gallery</FieldLabel>
                  <FieldDescription>
                    Provide your business gallery.
                  </FieldDescription>
                </FieldContent>
              </Field>
              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel htmlFor="appearance">
                    Contact Information
                  </FieldLabel>
                  <FieldDescription>
                    Provide your business contact information.
                  </FieldDescription>
                </FieldContent>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
