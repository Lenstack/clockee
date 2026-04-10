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
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { BadgeX, Cookie, LogOut, Shield, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { createServerApi } from "@/lib/api";
import { toast } from "sonner";

interface SessionData {
  Id: string;
  UserId: string;
  AccessTokenJti: string;
  IpAddress: string;
  UserAgent: string;
  AccessTokenExpiresAt: string;
  LastActivityAt: string;
  CreatedAt: string;
}

export const AccountSecurityPage = () => {
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showEnableDialog, setShowEnableDialog] = useState(false);
  const [showDisableDialog, setShowDisableDialog] = useState(false);
  const [showBackupCodesDialog, setShowBackupCodesDialog] = useState(false);
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
  const [showChangePasswordDialog, setShowChangePasswordDialog] = useState(false);
  const [sessionToRevoke, setSessionToRevoke] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [twoFactorSecret, setTwoFactorSecret] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>("");

  // Fetch sessions on mount
  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const api = await createServerApi("private");
        const response = await api.authentication.GetSessions();
        if (response.code === 200 && response.sessions) {
          setSessions(response.sessions);
          // Set current session (first one with latest activity)
          if (response.sessions.length > 0) {
            setCurrentSessionId(response.sessions[0].Id);
          }
        }
      } catch (error) {
        console.error("Failed to fetch sessions:", error);
      }
    };
    fetchSessions();
  }, []);

  const handleRevokeSession = async (sessionId: string) => {
    setSessionToRevoke(sessionId);
    setShowRevokeDialog(true);
  };

  const confirmRevokeSession = async () => {
    if (!sessionToRevoke) return;

    setIsLoading(true);
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.DeleteSession(sessionToRevoke);
      if (response.code === 200) {
        toast.success("Session revoked successfully.");
        setSessions(sessions.filter(s => s.Id !== sessionToRevoke));
        setShowRevokeDialog(false);
        setSessionToRevoke(null);
      } else {
        toast.error(response.message || "Failed to revoke session.");
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTwoFactorToggle = async (enabled: boolean) => {
    if (enabled) {
      setShowEnableDialog(true);
    } else {
      setShowDisableDialog(true);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast.error("New passwords don't match.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setIsLoading(true);
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.ChangePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      
      if (response.code === 200) {
        toast.success("Password changed successfully.");
        setShowChangePasswordDialog(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast.error(response.message || "Failed to change password.");
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnableTwoFactor = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      toast.error("Please enter a valid 6-digit code from your authenticator app.");
      return;
    }

    setIsLoading(true);
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.EnableTwoFactor({
        code: verificationCode,
        secret: twoFactorSecret,
      });
      
      if (response.code === 200) {
        setBackupCodes(response.backup_codes || []);
        setTwoFactorEnabled(true);
        setShowEnableDialog(false);
        setShowBackupCodesDialog(true);
        setVerificationCode("");
      } else {
        toast.error(response.message || "Failed to enable 2FA. Please check your code and try again.");
      }
    } catch (error) {
      toast.error("An error occurred: " + String(error));
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableTwoFactor = async () => {
    setIsLoading(true);
    try {
      const api = await createServerApi("private");
      const response = await api.authentication.DisableTwoFactor({
        code: verificationCode,
      });
      
      if (response.code === 200) {
        toast.success("Two-factor authentication disabled.");
        setTwoFactorEnabled(false);
        setShowDisableDialog(false);
        setVerificationCode("");
      } else {
        toast.error(response.message || "Failed to disable 2FA. Please check your code.");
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
      action: "manage-sessions",
    },
    {
      id: 4,
      name: "Change Password",
      description: "Update your account password.",
      isActive: false,
      action: "change-password",
    },
  ];

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString();
    } catch {
      return "Unknown";
    }
  };

  const getDeviceInfo = (userAgent: string) => {
    if (userAgent.includes("Chrome")) return "Chrome";
    if (userAgent.includes("Firefox")) return "Firefox";
    if (userAgent.includes("Safari")) return "Safari";
    if (userAgent.includes("Edge")) return "Edge";
    return "Unknown Browser";
  };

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
              ) : setting.action === "change-password" ? (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setShowChangePasswordDialog(true)}
                >
                  Change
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
          <div className="space-y-2">
            <FieldLabel htmlFor="verification-code">Verification Code</FieldLabel>
            <Input
              id="verification-code"
              type="text"
              placeholder="000000"
              maxLength={6}
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
            <p className="text-xs text-muted-foreground">Enter the 6-digit code from your authenticator app.</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleEnableTwoFactor} disabled={isLoading || verificationCode.length !== 6}>
              {isLoading ? "Verifying..." : "Enable 2FA"}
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
          <div className="space-y-2">
            <FieldLabel htmlFor="disable-verification-code">Enter code to disable</FieldLabel>
            <Input
              id="disable-verification-code"
              type="text"
              placeholder="000000"
              maxLength={6}
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
            <p className="text-xs text-muted-foreground">Enter the 6-digit code from your authenticator app to confirm.</p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDisableTwoFactor}
              disabled={isLoading || verificationCode.length !== 6}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disable 2FA
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Backup Codes Dialog */}
      <AlertDialog open={showBackupCodesDialog} onOpenChange={setShowBackupCodesDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-green-500/10 text-green-600">
              <ShieldCheck className="w-8 h-8" />
            </AlertDialogMedia>
            <AlertDialogTitle>Two-Factor Enabled!</AlertDialogTitle>
            <AlertDialogDescription>
              Save these backup codes in a safe place. You can use them to access your account if you lose your authenticator device.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid grid-cols-2 gap-2 p-4 bg-muted rounded-lg">
            {backupCodes.map((code, index) => (
              <code key={index} className="text-sm font-mono text-center py-1 bg-background rounded">
                {code}
              </code>
            ))}
          </div>
          <p className="text-sm text-destructive">
            Each code can only be used once.
          </p>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowBackupCodesDialog(false)}>
              I've saved my codes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Change Password Dialog */}
      <AlertDialog open={showChangePasswordDialog} onOpenChange={setShowChangePasswordDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Password</AlertDialogTitle>
            <AlertDialogDescription>
              Enter your current password and choose a new password.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <FieldLabel htmlFor="current-password">Current Password</FieldLabel>
              <Input
                id="current-password"
                type="password"
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <FieldLabel htmlFor="new-password">New Password</FieldLabel>
              <Input
                id="new-password"
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <FieldLabel htmlFor="confirm-new-password">Confirm New Password</FieldLabel>
              <Input
                id="confirm-new-password"
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleChangePassword}
              disabled={isLoading || !currentPassword || !newPassword || !confirmPassword}
            >
              {isLoading ? "Changing..." : "Change Password"}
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
        {sessions.length > 0 ? (
          sessions.map((session) => (
            <Item variant="outline" key={session.Id} className="bg-card">
              <ItemMedia variant="icon">
                <Cookie className="w-4 h-4" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{getDeviceInfo(session.UserAgent)}</ItemTitle>
                <ItemDescription>{session.IpAddress}</ItemDescription>
                <ItemDescription className="text-xs">Last active: {formatDate(session.LastActivityAt)}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Badge
                  variant="secondary"
                  className={
                    session.Id === currentSessionId
                      ? "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                      : ""
                  }
                >
                  <BadgeX data-icon="inline-start" />
                  {session.Id === currentSessionId ? "Active" : "Inactive"}
                </Badge>
                {session.Id !== currentSessionId && (
                  <Button 
                    variant="outline" 
                    size="icon-sm"
                    onClick={() => handleRevokeSession(session.Id)}
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                )}
              </ItemActions>
            </Item>
          ))
        ) : (
          <div className="col-span-full text-center py-4 text-muted-foreground">
            No active sessions found.
          </div>
        )}
      </div>
    </div>
  );
};
