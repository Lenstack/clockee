import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { MessageCircle, Plus, Search } from "lucide-react";

export default function ConversationsPage() {
  return (
    <div className="h-full flex flex-col md:flex-row">
      {/* Left panel — 20% on md+ */}
      <div className="py-24 border-b md:border-b-0 md:border-r bg-background/50 md:basis-1/5">
        <div className="p-4 border-b">
          <ButtonGroup className="w-full">
            <Input placeholder="Search Conversations..." />
            <Button variant="outline" aria-label="Search">
              <Search className="w-4 h-4" />
            </Button>
            <Button variant="outline" aria-label="Create Conversation">
              <Plus className="w-4 h-4" />
            </Button>
          </ButtonGroup>
        </div>
        <div className="flex flex-col">
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
          <div className="p-4 border-b">Title</div>
        </div>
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
              <Plus className="w-4 h-4" />
              Create Conversation
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    </div>
  );
}
