import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogMedia,
} from "@/components/ui/alert-dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { BadgeX, Cookie, LogOut, Shield, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { createServerApi } from "@/lib/api";
import { toast } from "sonner";

export const AccountSecurityPage = () => {
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showEnableDialog, setShowEnableDialog] = useState(false);
  const [showDisableDialog, setShowDisableDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleTwoFactorToggle = async (enabled: boolean) => {
    if (enabled) {
      setShowEnableDialog(true);
    } else {
      setShowDisableDialog(true);
    }
  };

  const handleEnableTwoFactor = async () => {
    setIsLoading(true);
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.EnableTwoFactor({
        code: "",
        secret: "",
      });
      
      if (response.code === 200) {
        toast.success("Two-factor authentication setup initiated. Please verify with your authenticator app.");
        setShowEnableDialog(false);
      } else {
        toast.error(response.message || "Failed to enable 2FA");
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const securitySettings = [
    {
      id: 1,
      name: "Two-Factor Authentication",
      description: "Enable two-factor authentication for enhanced account security.",
      isActive: twoFactorEnabled,
      icon: twoFactorEnabled ? ShieldCheck : Shield,
      iconClassName: twoFactorEnabled ? "text-green-500" : "text-muted-foreground",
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
      description: "Automatically log out inactive sessions after a period of time.",
      isActive: false,
    },
    {
      id: 4,
      name: "Password Strength Enforcement",
      description: "Require strong passwords with regular updates.",
      isActive: true,
    },
  ];

  const sessionHistory = [
    {
      id: "14662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: false,
    },
    {
      id: "24662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: true,
    },
    {
      id: "34662add-3bf8-49b8-a082-c957ee6679be",
      userAgent: "Chrome 91.0.4472.124",
      ip: "192.168.1.1",
      createdAt: new Date("2023-01-01T12:00:00Z"),
      lastActivityAt: new Date("2023-01-01T12:00:00Z"),
      isActive: false,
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
              <div className="flex items-center gap-3">
                {setting.icon && (
                  <setting.icon className={`w-5 h-5 ${setting.iconClassName || ""}`} />
                )}
                <div>
                  <CardTitle className="text-sm">{setting.name}</CardTitle>
                  <CardDescription>{setting.description}</CardDescription>
                </div>
              </div>
              {setting.id === 1 ? (
                <Button 
                  variant={setting.isActive ? "outline" : "default"} 
                  size="sm"
                  onClick={() => handleTwoFactorToggle(!setting.isActive)}
                >
                  {setting.isActive ? "Manage" : "Enable"}
                </Button>
              ) : (
                <Switch checked={setting.isActive} />
              )}
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* 2FA Enable Dialog */}
      <AlertDialog open={showEnableDialog} onOpenChange={setShowEnableDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <ShieldAlert className="w-8 h-8" />
            </AlertDialogMedia>
            <AlertDialogTitle>Enable Two-Factor Authentication</AlertDialogTitle>
            <AlertDialogDescription>
              Scan the QR code with your authenticator app, then enter the verification code.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex justify-center p-4 bg-muted rounded-lg">
            <div className="w-48 h-48 bg-background flex items-center justify-center text-center text-sm text-muted-foreground border-2 border-dashed rounded">
              QR Code
            </div>
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Or enter the secret manually: <code className="bg-muted px-1 rounded text-xs">SECRET_KEY</code>
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleEnableTwoFactor} disabled={isLoading}>
              {isLoading ? "Setting up..." : "Continue"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 2FA Disable Dialog */}
      <AlertDialog open={showDisableDialog} onOpenChange={setShowDisableDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <ShieldAlert className="w-8 h-8" />
            </AlertDialogMedia>
            <AlertDialogTitle>Disable Two-Factor Authentication</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to disable two-factor authentication? Your account will be less secure.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="text-sm text-muted-foreground py-2">
            Enter the 6-digit code from your authenticator app to confirm.
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={async () => {
                setIsLoading(true);
                try {
                  const api = await createServerApi("private");
                  const response = await api.authentication.DisableTwoFactor({ code: "" });
                  if (response.code === 200) {
                    toast.success("Two-factor authentication disabled.");
                    setTwoFactorEnabled(false);
                    setShowDisableDialog(false);
                  } else {
                    toast.error(response.message || "Failed to disable 2FA");
                  }
                } catch (error) {
                  toast.error("An error occurred: " + String(error));
                } finally {
                  setIsLoading(false);
                }
              }}
              disabled={isLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disable 2FA
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Current Session History</CardTitle>
            <CardDescription className="text-sm">Last 30 days</CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {sessionHistory.map((session, key) => (
          <Item variant="outline" key={key} className="bg-card">
            <ItemMedia variant="icon">
              <Cookie className="w-4 h-4" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{session.userAgent}</ItemTitle>
              <ItemDescription>{session.ip}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge
                variant="secondary"
                className={
                  session.isActive
                    ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                    : ""
                }
              >
                <BadgeX data-icon="inline-start" />
                {session.isActive ? "Active" : "Inactive"}
              </Badge>
              <Button variant="outline" size="icon-sm">
                <LogOut className="w-4 h-4" />
              </Button>
            </ItemActions>
          </Item>
        ))}
      </div>
    </div>
  );
};
