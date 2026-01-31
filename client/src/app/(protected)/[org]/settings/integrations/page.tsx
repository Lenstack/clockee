import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function IntegrationsPage() {
  return (
    <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-2">
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">
              Google Calendar Integration
            </CardTitle>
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
            <CardTitle className="text-sm">
              Outlook Calendar Integration
            </CardTitle>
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
            <CardTitle className="text-sm">
              Apple Calendar Integration
            </CardTitle>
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
            <CardTitle className="text-sm">WhatsApp Integration</CardTitle>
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
            <CardTitle className="text-sm">Instagram Integration</CardTitle>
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
            <CardTitle className="text-sm">
              Facebook Messenger Integration
            </CardTitle>
            <CardDescription>
              Integrate with Messenger for customer interactions.
            </CardDescription>
          </div>
          <Switch />
        </CardHeader>
      </Card>
    </div>
  );
}
