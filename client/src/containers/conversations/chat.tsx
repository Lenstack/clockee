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
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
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
      <div className="p-4 md:p-6 border-t border-[#2a2a2a]">
        <div className="max-w-3xl mx-auto">
          <div className="bg-[#1a1a1a] rounded-2xl border border-[#2a2a2a] p-4">
            {/* Add Context Button */}
            <button className="flex items-center gap-2 text-[#888] hover:text-white transition-colors mb-3">
              <Paperclip className="w-4 h-4" />
              <span className="text-sm">Add context</span>
            </button>

            {/* Text Input */}
            <Textarea
              placeholder="Ask, search, or make anything..."
              className="bg-transparent border-0 text-white placeholder:text-[#666] resize-none min-h-15 focus-visible:ring-0 p-0 text-base"
            />

            {/* Bottom Controls */}
            <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#2a2a2a]">
              <div className="flex items-center gap-4">
                <button className="text-[#888] hover:text-white transition-colors text-sm">
                  Auto
                </button>
                <button className="flex items-center gap-2 text-[#888] hover:text-white transition-colors text-sm">
                  <Globe className="w-4 h-4" />
                  <span>All Sources</span>
                </button>
              </div>
              <Button
                size="icon"
                className="bg-white hover:bg-gray-200 text-black rounded-full w-8 h-8 disabled:opacity-50 disabled:bg-[#2a2a2a] disabled:text-[#666]"
              >
                <ArrowUp className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
