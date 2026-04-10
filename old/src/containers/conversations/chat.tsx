import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { entities } from "@/generated/client";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  ArrowUp,
  Paperclip,
  Mic,
  Bot,
  Cog,
  History,
} from "lucide-react";

export const ConversationChat = ({
  conversation,
  unSelectConversation,
}: {
  conversation: entities.Conversation | null;
  unSelectConversation: () => void;
}) => {
  const messages = [
    {
      id: "1",
      role: "assistant",
      content: "Hello! How can I help you today?",
    },
    {
      id: "2",
      role: "user",
      content: "Can you explain how this chat UI works?",
    },
    {
      id: "3",
      role: "assistant",
      content:
        "Sure. Messages are rendered from an array, and their alignment and styling change based on the role (user vs assistant).",
    },
    {
      id: "4",
      role: "user",
      content: "That makes sense. Can I customize the styles?",
    },
    {
      id: "5",
      role: "assistant",
      content:
        "Yes. You can modify the Tailwind classes or extend them conditionally using your `cn` utility.",
    },
  ];

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            onClick={unSelectConversation}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h2 className="text-base font-medium">{conversation?.Channel}</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-full">
            <History className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full">
            <Cog className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-6 overflow-y-auto px-4 py-6">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex max-w-3xl gap-3",
              message.role === "user" && "ml-auto flex-row-reverse",
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-medium">
              {message.role === "assistant" ? "AI" : "U"}
            </div>

            <div
              className={cn(
                "rounded-lg px-4 py-3 text-sm leading-relaxed",
                message.role === "assistant"
                  ? "bg-secondary text-secondary-foreground"
                  : "bg-foreground text-primary-foreground",
              )}
            >
              {message.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input Bar */}
      <div className="px-4 py-6">
        <div className="flex items-center gap-2 rounded-full border px-3 py-2">
          <Button variant="outline" size="icon" className="rounded-full">
            <Bot className="h-4 w-4" />
          </Button>

          <Button variant="outline" size="icon" className="rounded-full">
            <Paperclip className="h-4 w-4" />
          </Button>

          <Input
            placeholder="Type / for commands"
            className="rounded-full border-0 focus-visible:ring-0 bg-background dark:bg-background"
          />

          <Button variant="outline" size="icon" className="rounded-full">
            <Mic className="h-4 w-4" />
          </Button>

          <Button size="icon" className="rounded-full">
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
