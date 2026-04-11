/**
 * Social Sign In Form
 *
 * Phase 2: Migrated from /old/src/forms/(auth)/social.tsx
 * Provides social authentication buttons (Google, Microsoft, Discord)
 *
 * TODO: Implement real OAuth redirect logic
 */

import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const SocialForm = () => {
  // TODO: Implement OAuth redirect logic
  const isAuthenticating = false;

  const handleSocialSignIn = async (
    provider: "google" | "microsoft" | "discord" | "apple",
  ) => {
    // TODO: Replace with real OAuth redirect
    try {
      // For mock purposes, just show a toast
      toast.info("Social sign in", {
        description: `Redirecting to ${provider}...`,
      });

      // TODO: Implement actual OAuth flow
      // 1. Get redirect URL from backend
      // 2. Redirect user to OAuth provider
      // 3. Handle callback with auth token
    } catch (error) {
      toast.error("Social sign in failed", {
        description:
          error instanceof Error ? error.message : "Please try again",
      });
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          type="button"
          onClick={() => handleSocialSignIn("google")}
          disabled={isAuthenticating}
          className="w-full"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="0.98em"
            height="1em"
            viewBox="0 0 256 262"
            className="mr-2 h-4 w-4"
          >
            <path
              fill="#4285f4"
              d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622l38.755 30.023l2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"
            ></path>
            <path
              fill="#34a853"
              d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055c-34.523 0-63.824-22.773-74.269-54.25l-1.531.13l-40.298 31.187l-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"
            ></path>
            <path
              fill="#fbbc05"
              d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82c0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602z"
            ></path>
            <path
              fill="#eb4335"
              d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0C79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"
            ></path>
          </svg>
          <span>Google</span>
        </Button>

        <Button
          variant="outline"
          type="button"
          onClick={() => handleSocialSignIn("microsoft")}
          disabled={isAuthenticating}
          className="w-full"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="1em"
            height="1em"
            viewBox="0 0 256 256"
            className="mr-2 h-4 w-4"
          >
            <path fill="#f1511b" d="M121.666 121.666H0V0h121.666z"></path>
            <path fill="#80cc28" d="M256 121.666H134.335V0H256z"></path>
            <path fill="#00adef" d="M121.663 256.002H0V134.336h121.663z"></path>
            <path fill="#fbbc09" d="M256 256.002H134.335V134.336H256z"></path>
          </svg>
          <span>Microsoft</span>
        </Button>

        <Button
          variant="outline"
          type="button"
          onClick={() => handleSocialSignIn("discord")}
          disabled={isAuthenticating}
          className="w-full"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            x="0px"
            y="0px"
            width="100"
            height="100"
            viewBox="0 0 48 48"
            className="mr-2 h-4 w-4"
          >
            <path
              fill="#8c9eff"
              d="M40,12c0,0-4.585-3.588-10-4l-0.488,0.976C34.408,10.174,36.654,11.891,39,14c-4.045-2.065-8.039-4-15-4s-10.955,1.935-15,4c2.346-2.109,5.018-4.015,9.488-5.024L18,8c-5.681,0.537-10,4-10,4s-5.121,7.425-6,22c5.162,5.953,13,6,13,6l1.639-2.185C13.857,36.848,10.715,35.121,8,32c3.238,2.45,8.125,5,16,5s12.762-2.55,16-5c-2.715,3.121-5.857,4.848-8.639,5.815L33,40c0,0,7.838-0.047,13-6C45.121,19.425,40,12,40,12z M17.5,30c-1.933,0-3.5-1.791-3.5-4c0-2.209,1.567-4,3.5-4s3.5,1.791,3.5,4C21,28.209,19.433,30,17.5,30z M30.5,30c-1.933,0-3.5-1.791-3.5-4c0-2.209,1.567-4,3.5-4s3.5,1.791,3.5,4C34,28.209,32.433,30,30.5,30z"
            ></path>
          </svg>
          <span>Discord</span>
        </Button>

        <Button
          variant="outline"
          type="button"
          onClick={() => handleSocialSignIn("apple")}
          disabled={isAuthenticating}
          className="w-full"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="1em"
            height="1em"
            viewBox="0 0 256 256"
            className="mr-2 h-4 w-4"
          >
            <path
              fill="currentColor"
              d="M194.566 176.258c-2.818 6.547-6.188 12.596-10.123 18.115c-5.256 7.498-9.593 12.594-12.95 15.34c-5.153 4.415-10.697 6.664-16.67 6.719c-4.262 0-9.416-1.194-15.436-3.629c-6.041-2.435-11.582-3.631-16.578-3.631c-5.294 0-10.99 1.196-17.06 3.631c-6.092 2.435-11.012 3.671-14.802 3.671c-5.683 0-11.427-2.249-17.284-6.719c-3.572-2.637-8.095-7.734-13.525-15.34c-5.796-8.098-10.562-17.506-14.276-28.236c-3.959-11.621-5.951-22.475-5.951-32.574c0-12.028 2.669-22.386 8.005-31.072c4.235-7.098 9.875-12.632 16.925-16.553c7.047-3.923 14.687-5.911 22.946-5.911c4.383 0 10.117 1.353 17.178 4.018c7.04 2.665 11.58 4.019 13.658 4.019c1.507 0 6.681-1.542 15.538-4.61c8.321-2.856 15.33-3.996 21.142-3.996c11.854 0 22.012 3.648 30.478 10.929c-9.236 5.664-13.85 13.652-13.85 23.947c0 7.855 2.891 14.423 8.683 19.733c4.432 4.141 9.965 6.21 16.578 6.21c.902 0 2.03-.111 3.382-.334zM128.546 67.698c0 5.689-2.093 11.018-6.278 15.977c-4.952 5.743-10.946 9.085-17.414 9.085c-.62 0-1.329-.053-2.129-.126c-1.259-5.996.617-11.972 5.138-17.383c4.815-5.784 12.614-9.818 20.683-7.553zm0 0"
            ></path>
          </svg>
          <span>Apple</span>
        </Button>
      </div>
    </div>
  );
};
