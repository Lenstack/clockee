import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { MessageCircle } from "lucide-react";

export default function ConversationsPage() {
  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* Left panel — 20% on md+ */}
      <div className="py-32 border-b md:border-b-0 md:border-r bg-background/50 p-4 md:basis-1/5">
        <h1>Conversations List</h1>
      </div>

      {/* Right panel — 80% on md+ */}
      <div className="py-32 p-4 md:basis-4/5 flex justify-center items-center">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MessageCircle />
            </EmptyMedia>
            <EmptyTitle>No conversation selected</EmptyTitle>
            <EmptyDescription>
              Select a conversation to view its details.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="sm">
              Create Conversation
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
