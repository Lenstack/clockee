import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Sliders, RefreshCcw } from "lucide-react";

export const AccountPreferencesPageError = () => {
  return (
    <Empty className="h-full bg-muted/30">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Sliders className="h-4 w-4" />
        </EmptyMedia>
        <EmptyTitle>Error Loading Preferences</EmptyTitle>
        <EmptyDescription className="max-w-xs text-pretty">
          You&apos;re all captured up. Your preferences will appear here.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline">
          <RefreshCcw data-icon="inline-start" />
          Refresh
        </Button>
      </EmptyContent>
    </Empty>
  );
};
