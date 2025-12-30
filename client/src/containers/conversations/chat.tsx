"use client";

import type React from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Paperclip, ArrowUp, Globe } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export const ConversationChat = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content: "Hello! How can I help you today?",
      timestamp: new Date(),
    },
  ]);

  const [inputValue, setInputValue] = useState("");

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");

    // Simulated AI response
    setTimeout(() => {
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "This is a simulated response from the AI assistant.",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, aiMessage]);
    }, 1000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-[#2a2a2a]">
        <Button size="icon" variant="ghost" className="text-white">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h2 className="text-white text-lg font-medium">Conversation</h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "flex gap-3 max-w-3xl",
              message.role === "user" && "ml-auto flex-row-reverse",
            )}
          >
            <div
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm",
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

      {/* Input */}
      <div className="p-4 border-t border-[#2a2a2a]">
        <div className="bg-[#1a1a1a] rounded-2xl border border-[#2a2a2a] p-4">
          <button className="flex items-center gap-2 text-[#888] mb-3">
            <Paperclip className="w-4 h-4" />
            <span className="text-sm">Add context</span>
          </button>

          <Textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask, search, or make anything..."
            className="bg-transparent border-0 text-white resize-none min-h-15 focus-visible:ring-0 p-0"
          />

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#2a2a2a]">
            <div className="flex items-center gap-4 text-sm text-[#888]">
              <span>Auto</span>
              <span className="flex items-center gap-1">
                <Globe className="w-4 h-4" /> All Sources
              </span>
            </div>

            <Button
              size="icon"
              onClick={handleSend}
              disabled={!inputValue.trim()}
              className="bg-white text-black rounded-full w-8 h-8 disabled:opacity-50"
            >
              <ArrowUp className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
