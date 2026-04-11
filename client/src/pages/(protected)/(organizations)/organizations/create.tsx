/**
 * Create Organization Page
 *
 * Phase 6: Organizations - Standalone page for creating organizations
 * Alternative to using CustomSheet in organizations list
 *
 * Features:
 * - Uses CreateOrganizationForm
 * - Provides dedicated page for org creation
 * - Back navigation to organizations list
 *
 * TODO: Add navigation after successful creation
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateOrganizationForm } from "@/forms/organizations/create-organization-form";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";

/**
 * Create organization page component
 */
export const CreateOrganizationPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="-ml-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </div>
          <CardTitle>Create Organization</CardTitle>
          <CardDescription>
            Create a new organization to manage your business operations and
            team collaboration.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateOrganizationForm />
        </CardContent>
      </Card>
    </div>
  );
};
