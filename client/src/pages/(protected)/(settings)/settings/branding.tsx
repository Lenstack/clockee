/**
 * Branding Page
 * 
 * Phase 4 Task P4-T01: Migrate settings pages
 * Migrated from: /old/src/pages/(protected)/(settings)/branding.tsx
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

export const BrandingPage = () => {
  return (
    <div className="p-4 grid grid-cols-1 gap-2">
      <Card className="shadow-none">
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
                  <FieldDescription>
                    Provide your business logo.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center justify-between gap-2">
                  <Avatar size="lg">
                    <AvatarImage
                      src="https://github.com/shadcn.png"
                      alt="@shadcn"
                    />
                    <AvatarFallback>CN</AvatarFallback>
                  </Avatar>
                  <Button variant="outline">Save</Button>
                </div>
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <FieldDescription>
                    Provide your business name.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center justify-between gap-2">
                  <Input id="name" placeholder="acme" />
                  <Button variant="outline">Save</Button>
                </div>
              </Field>
              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="description">Description</FieldLabel>
                  <FieldDescription>
                    Provide your business description.
                  </FieldDescription>
                </FieldContent>
                <div className="flex items-center justify-between gap-2">
                  <Input id="description" placeholder="acme is awesome" />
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
