import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UpdateOrganizationForm } from "@/forms/(organizations)/update";

export const SettingsPage = () => {
  return (
    <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Organization Information</CardTitle>
          <CardDescription>
            Can be changed by editing the organization name in the settings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UpdateOrganizationForm
            organizationId={""}
            defaultValues={{
              name: "string",
              slug: "string",
              image: "string",
              website: "string",
              phone: "string",
              address: "string",
              timezone: "string",
              locale: "string",
              metadata: {},
              settings: {},
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
};
