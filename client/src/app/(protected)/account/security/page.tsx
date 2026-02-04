import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function AccountSecurityPage() {
  const securitySettings = [
    {
      id: 1,
      name: "Two-Factor Authentication",
      description:
        "Enable two-factor authentication for enhanced account security.",
      isActive: false,
    },
    {
      id: 2,
      name: "Login Alerts",
      description: "Receive email alerts for suspicious login attempts.",
      isActive: true,
    },
    {
      id: 3,
      name: "Session Management",
      description:
        "Automatically log out inactive sessions after a period of time.",
      isActive: false,
    },
    {
      id: 4,
      name: "Password Strength Enforcement",
      description: "Require strong passwords with regular updates.",
      isActive: true,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Sessions</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              1
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Failed Logins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Security Events</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              2
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Last Audit</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              1d
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {securitySettings.map((setting, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm">{setting.name}</CardTitle>
                <CardDescription>{setting.description}</CardDescription>
              </div>
              <Switch checked={setting.isActive} />
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
