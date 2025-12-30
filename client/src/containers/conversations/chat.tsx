import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowUp, Globe, Paperclip } from "lucide-react";

export const ConversationChat = ({ messages }: { messages: any[] }) => {
  return (
    <div className="w-full h-full flex flex-col">
      {/* Mobile Header with Back Button */}
      <div className="md:hidden flex items-center gap-3 p-4 border-b border-[#2a2a2a]">
        <Button
          size="icon"
          variant="ghost"
          className="text-white hover:bg-[#1a1a1a]"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h2 className="text-white text-lg font-medium">Conversation</h2>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto space-y-6">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3 max-w-3xl",
              message.role === "user" ? "ml-auto flex-row-reverse" : "",
            )}
          >
            <div
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                message.role === "assistant"
                  ? "bg-[#1a1a1a] text-white"
                  : "bg-[#2a2a2a] text-white",
              )}
            >
              {message.role === "assistant" ? "AI" : "U"}
            </div>
            <div
              className={cn(
                "rounded-lg px-4 py-3 text-sm",
                message.role === "assistant"
                  ? "bg-[#1a1a1a] text-[#e5e5e5]"
                  : "bg-[#2a2a2a] text-white",
              )}
            >
              {message.content}
            </div>
          </div>
        ))}
      </div>

      {/* Input Area matching second image design */}
      <div className="border-t"></div>
    </div>
  );
};
