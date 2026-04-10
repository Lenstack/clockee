/**
 * Not Found Page (404)
 * 
 * Phase 8: 404 error page
 * Displays when route is not found
 * 
 * TODO: Add suggested pages based on user role
 */

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { useNavigate } from "react-router";

/**
 * Not found page component
 * 
 * @returns 404 page JSX
 */
export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Empty>
        <EmptyHeader>
          <EmptyTitle className="text-6xl font-bold">404</EmptyTitle>
          <EmptyDescription className="text-lg">
            The page you&apos;re looking for doesn&apos;t exist.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="space-y-4">
          <p className="text-muted-foreground">
            This might be because:
          </p>
          <ul className="text-muted-foreground list-disc list-inside space-y-1">
            <li>The page was moved or deleted</li>
            <li>The URL is incorrect</li>
            <li>You don&apos;t have access to this page</li>
          </ul>
          <div className="flex gap-3 pt-4">
            <Button onClick={() => navigate(-1)} variant="outline">
              Go back
            </Button>
            <Button onClick={() => navigate("/")}>
              Go home
            </Button>
          </div>
          <EmptyDescription className="pt-4">
            Need help? <a href="/support" className="underline hover:text-foreground">Contact support</a>
          </EmptyDescription>
        </EmptyContent>
      </Empty>
    </div>
  );
}
