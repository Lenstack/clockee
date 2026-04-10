/**
 * PWABadge Component
 * 
 * Phase 8: PWA update notification
 * Shows when new service worker version is available
 * 
 * TODO: Customize appearance to match theme
 * TODO: Add auto-update option
 */

import { useState, useEffect } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@/components/ui/button";
import { RefreshCw, X } from "lucide-react";

/**
 * PWABadge component props
 */
export interface PWABadgeProps {
  /** Custom class name */
  className?: string;
}

/**
 * PWA update notification badge
 * 
 * Displays when a new service worker version is available.
 * Users can choose to reload for the update or dismiss.
 * 
 * @param props - Component props
 * @returns Badge JSX
 */
export function PWABadge({ className = "" }: PWABadgeProps) {
  const [isVisible, setIsVisible] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      // Check for updates every hour
      const period = 60 * 60 * 1000;
      
      if (period <= 0) return;
      
      if (r?.active?.state === "activated") {
        registerPeriodicSync(period, swUrl, r);
      } else if (r?.installing) {
        r.installing.addEventListener("statechange", (e) => {
          const sw = e.target as ServiceWorker;
          if (sw.state === "activated") {
            registerPeriodicSync(period, swUrl, r);
          }
        });
      }
    },
    // Auto-show refresh prompt when new version available
    onNeedRefresh() {
      setIsVisible(true);
      setNeedRefresh(true);
    },
  });

  const handleReload = () => {
    updateServiceWorker(true);
    setIsVisible(false);
  };

  const handleClose = () => {
    setIsVisible(false);
    setNeedRefresh(false);
  };

  // Hide badge if not needing refresh
  useEffect(() => {
    if (!needRefresh) {
      setIsVisible(false);
    }
  }, [needRefresh]);

  if (!isVisible || !needRefresh) {
    return null;
  }

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 animate-in fade-in slide-in-from-bottom-4 ${className}`}
      role="alert"
      aria-labelledby="pwa-refresh-message"
    >
      <div className="bg-background border rounded-lg shadow-lg p-4 max-w-sm">
        <div className="flex items-start gap-3">
          <RefreshCw className="h-5 w-5 text-primary animate-spin-slow" />
          <div className="flex-1">
            <p
              id="pwa-refresh-message"
              className="text-sm font-medium"
            >
              New content available
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Click reload to update to the latest version.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={handleClose}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Button>
        </div>
        <div className="flex justify-end gap-2 mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleClose}
          >
            Later
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={handleReload}
          >
            Reload
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Register periodic sync to check for service worker updates
 * 
 * @param period - Check interval in milliseconds
 * @param swUrl - Service worker URL
 * @param r - Service worker registration
 */
function registerPeriodicSync(
  period: number,
  swUrl: string,
  r: ServiceWorkerRegistration,
) {
  setInterval(async () => {
    // Don't check if offline
    if ("onLine" in navigator && !navigator.onLine) {
      return;
    }

    try {
      const resp = await fetch(swUrl, {
        cache: "no-store",
        headers: {
          cache: "no-store",
          "cache-control": "no-cache",
        },
      });

      if (resp?.status === 200) {
        await r.update();
      }
    } catch (error) {
      console.warn("Service worker update check failed:", error);
    }
  }, period);
}

export default PWABadge;
