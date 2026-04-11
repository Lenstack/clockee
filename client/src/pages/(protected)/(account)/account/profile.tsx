/**
 * Account Profile Page
 *
 * Phase 4 Task P4-T02: Migrate account pages
 * Migrated from: /old/src/pages/(protected)/(account)/profile.tsx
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
// TODO: Implement useAuth or useSession hook
import { useState } from "react";

// Mock user data
const mockUser = {
  name: "John Doe",
  email: "john@example.com",
  avatar: null,
  role: "Admin",
  createdAt: "2024-01-01",
};

export const AccountProfilePage = () => {
  // TODO: Replace with real user data from auth context
  const [user] = useState(mockUser);

  return (
    <div className="p-4 grid gap-4">
      <Card className="shadow-none">
        <CardContent>
          <FieldSet>
            <FieldLegend>Profile Information</FieldLegend>
            <FieldDescription>
              Update your personal information and profile details.
            </FieldDescription>

            <FieldGroup>
              <Separator />

              <Field>
                <FieldContent>
                  <FieldLabel>Profile Photo</FieldLabel>
                  <FieldDescription>
                    Upload a profile photo to personalize your account.
                  </FieldDescription>
                </FieldContent>

                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={user.avatar || undefined} />
                    <AvatarFallback>
                      {user.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar>

                  {/* TODO: Implement image upload when backend endpoint is ready */}
                  <Button variant="outline" disabled>
                    Upload Photo
                  </Button>
                </div>
              </Field>

              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="name">Full Name</FieldLabel>
                  <FieldDescription>
                    Your full name as it appears on your account.
                  </FieldDescription>
                </FieldContent>

                <div className="flex gap-2">
                  <Input
                    id="name"
                    placeholder="John Doe"
                    defaultValue={user.name}
                  />
                  <Button variant="outline">Save</Button>
                </div>
              </Field>

              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <FieldDescription>
                    The email address associated with your account.
                  </FieldDescription>
                </FieldContent>

                <div className="flex gap-2">
                  <Input
                    id="email"
                    type="email"
                    placeholder="john@example.com"
                    defaultValue={user.email}
                  />
                  <Button variant="outline">Save</Button>
                </div>
              </Field>

              <Field>
                <FieldContent>
                  <FieldLabel htmlFor="role">Role</FieldLabel>
                  <FieldDescription>
                    Your role in the organization.
                  </FieldDescription>
                </FieldContent>

                <div className="flex items-center gap-2">
                  <Input
                    id="role"
                    value={user.role}
                    disabled
                    className="bg-muted"
                  />
                  <Button variant="outline" disabled>
                    Change Role
                  </Button>
                </div>
              </Field>

              <Field>
                <FieldContent>
                  <FieldLabel>Account Created</FieldLabel>
                  <FieldDescription>
                    The date when your account was created.
                  </FieldDescription>
                </FieldContent>

                <div className="text-sm text-muted-foreground">
                  {user.createdAt}
                </div>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
