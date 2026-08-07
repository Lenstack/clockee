import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Palette, RefreshCcw } from "lucide-react";

export const BrandingPageError = () => {
  return (
    <Empty className="h-full bg-muted/30">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Palette className="h-4 w-4" />
        </EmptyMedia>
        <EmptyTitle>Error Loading Branding</EmptyTitle>
        <EmptyDescription className="max-w-xs text-pretty">
          You&apos;re all caught up. Your branding settings will appear here.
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
