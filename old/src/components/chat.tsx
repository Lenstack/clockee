import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useStore } from "@nanostores/react";
import type { Atom, WritableAtom } from "nanostores";
import { useEffect, useRef, type KeyboardEvent } from "react";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type ChatProps = {
  messagesStore: Atom<ChatMessage[]>;
  draftMessageStore: WritableAtom<string>;
  addUserMessage: (content: string) => void;
  title?: string;
  onBack?: () => void;
  inputPlaceholder?: string;
};

export const Chat = ({
  messagesStore,
  draftMessageStore,
  addUserMessage,
  title,
  onBack,
  inputPlaceholder = "Type / for commands",
}: ChatProps) => {
  const messages = useStore(messagesStore);
  const draft = useStore(draftMessageStore);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      addUserMessage(trimmed);
      draftMessageStore.set("");
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button
              variant="outline"
              size="icon"
              className="rounded-full"
              onClick={onBack}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <h2 className="text-base font-medium">{title ?? "Chat"}</h2>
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
        <div ref={messagesEndRef} />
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
            placeholder={inputPlaceholder}
            value={draft}
            onChange={(e) => draftMessageStore.set(e.target.value)}
            onKeyDown={handleKeyDown}
            className="rounded-full border-0 focus-visible:ring-0 bg-background dark:bg-background"
          />
          <Button variant="outline" size="icon" className="rounded-full">
            <Mic className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            className="rounded-full"
            onClick={handleSend}
            disabled={!draft.trim()}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
