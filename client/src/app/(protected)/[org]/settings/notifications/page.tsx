import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function NotificationsPage() {
  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Push Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Email Notifications</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Email Notifications</CardTitle>
              <CardDescription>
                Receive notifications via email for selected categories.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm"> SMS Notifications</CardTitle>
              <CardDescription>
                Receive notifications via SMS (requires phone verification).
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">WhatsApp Notifications</CardTitle>
              <CardDescription>
                Receive notifications via WhatsApp integration.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm"> Push Notifications</CardTitle>
              <CardDescription>
                Receive push notifications on mobile/web apps.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">In-App Notifications</CardTitle>
              <CardDescription>
                Receive notifications within the dashboard.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Booking Notifications</CardTitle>
              <CardDescription>
                Alerts for new bookings and confirmations.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">
                Cancellation Notifications
              </CardTitle>
              <CardDescription>
                Alerts for cancellations or reschedules.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Reminder Notifications</CardTitle>
              <CardDescription>Pre-appointment reminders.</CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Payment Notifications</CardTitle>
              <CardDescription>
                Receipts, failures, and refunds.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Payout Notifications</CardTitle>
              <CardDescription>Alerts for Stripe payouts.</CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">System Notifications</CardTitle>
              <CardDescription>
                Platform updates and security alerts.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm"> AI Notifications</CardTitle>
              <CardDescription>
                Alerts for AI conversations and escalations.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm"> Quiet Hours</CardTitle>
              <CardDescription>
                Suppress notifications during specified times.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm"> All Notifications</CardTitle>
              <CardDescription>
                Global toggle for all notification types.
              </CardDescription>
            </div>
            <Switch />
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
