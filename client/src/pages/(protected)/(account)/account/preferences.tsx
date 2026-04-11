/**
 * Account Preferences Page
 *
 * Phase 4 Task P4-T02: Migrate account pages
 * Created new page for user preferences (not in old source)
 */

import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { useState } from "react";

export const AccountPreferencesPage = () => {
  const [preferences, setPreferences] = useState({
    darkMode: false,
    emailNotifications: true,
    pushNotifications: false,
    weeklyReports: true,
    language: "en",
    timezone: "UTC",
    dateFormat: "MM/DD/YYYY",
  });

  return (
    <div className="p-4 space-y-4">
      <Card className="shadow-none">
        <CardContent>
          <FieldSet>
            <FieldLegend>Appearance Preferences</FieldLegend>
            <FieldDescription>
              Customize how the application looks and feels.
            </FieldDescription>

            <FieldGroup>
              <Separator />

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Dark Mode</FieldLabel>
                  <FieldDescription>
                    Enable dark mode for a better viewing experience in low
                    light.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  checked={preferences.darkMode}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, darkMode: checked })
                  }
                />
              </Field>

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Language</FieldLabel>
                  <FieldDescription>
                    Choose your preferred language for the interface.
                  </FieldDescription>
                </FieldContent>
                <div className="text-sm text-muted-foreground">
                  {preferences.language === "en" ? "English" : "Spanish"}
                </div>
              </Field>

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Timezone</FieldLabel>
                  <FieldDescription>
                    Set your timezone for accurate date and time display.
                  </FieldDescription>
                </FieldContent>
                <div className="text-sm text-muted-foreground">
                  {preferences.timezone}
                </div>
              </Field>

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Date Format</FieldLabel>
                  <FieldDescription>
                    Choose how dates are displayed throughout the application.
                  </FieldDescription>
                </FieldContent>
                <div className="text-sm text-muted-foreground">
                  {preferences.dateFormat}
                </div>
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardContent>
          <FieldSet>
            <FieldLegend>Notification Preferences</FieldLegend>
            <FieldDescription>
              Manage how and when you receive notifications.
            </FieldDescription>

            <FieldGroup>
              <Separator />

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Email Notifications</FieldLabel>
                  <FieldDescription>
                    Receive email notifications for important updates.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  checked={preferences.emailNotifications}
                  onCheckedChange={(checked) =>
                    setPreferences({
                      ...preferences,
                      emailNotifications: checked,
                    })
                  }
                />
              </Field>

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Push Notifications</FieldLabel>
                  <FieldDescription>
                    Receive push notifications in your browser.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  checked={preferences.pushNotifications}
                  onCheckedChange={(checked) =>
                    setPreferences({
                      ...preferences,
                      pushNotifications: checked,
                    })
                  }
                />
              </Field>

              <Field orientation="responsive">
                <FieldContent>
                  <FieldLabel>Weekly Reports</FieldLabel>
                  <FieldDescription>
                    Receive weekly summary reports via email.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  checked={preferences.weeklyReports}
                  onCheckedChange={(checked) =>
                    setPreferences({ ...preferences, weeklyReports: checked })
                  }
                />
              </Field>
            </FieldGroup>
          </FieldSet>
        </CardContent>
      </Card>
    </div>
  );
};
