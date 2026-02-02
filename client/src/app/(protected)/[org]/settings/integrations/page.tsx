import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function IntegrationsPage() {
  const integrations = [
    {
      type: "calendar",
      name: "Google",
      description: "Sync bookings with Google Calendar.",
      isConfigured: false,
      isActive: false,
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Integrations</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Google Calendar</CardTitle>
              <CardDescription>
                Sync bookings with Google Calendar.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Outlook Calendar</CardTitle>
              <CardDescription>
                Sync bookings with Microsoft Outlook.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Apple Calendar</CardTitle>
              <CardDescription>
                Sync bookings with Apple iCalendar.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>

        {/* Social Integrations */}
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">WhatsApp</CardTitle>
              <CardDescription>
                Handle conversations and bookings via WhatsApp.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Instagram</CardTitle>
              <CardDescription>
                Manage DMs and AI responses on Instagram.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Messenger</CardTitle>
              <CardDescription>
                Integrate with Messenger for customer interactions.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Telegram</CardTitle>
              <CardDescription>
                Integrate with Telegram for customer interactions.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
