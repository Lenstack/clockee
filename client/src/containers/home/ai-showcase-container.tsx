import { CheckCircle, Bot } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const keyPoints = [
  "Answers customer questions 24/7",
  "Handles booking automatically",
  "Learns from your knowledge base",
  "Provides scheduling analytics",
];

const mockConversation = [
  {
    role: "customer" as const,
    message: "Hi, I'd like to book a haircut for tomorrow afternoon.",
  },
  {
    role: "agent" as const,
    message: "I have 3 available slots tomorrow afternoon: 1:00 PM, 2:30 PM, and 4:00 PM. Which works best for you?",
  },
  {
    role: "customer" as const,
    message: "2:30 PM sounds perfect!",
  },
  {
    role: "agent" as const,
    message: "Booked! You're all set for tomorrow at 2:30 PM with Alex. I'll send you a reminder via WhatsApp. Anything else?",
  },
];

export const AIShowcaseContainer = () => {
  return (
    <section className="px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-6">
            <Badge variant="outline" className="rounded-full border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              <Bot className="mr-1 size-3.5" />
              AI-Powered
            </Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
              AI Agents That Work For You
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
              Powered by Google Gemini, Clockee AI agents understand your business inside and out. They handle customer conversations, manage bookings, and deliver insights — so your team can focus on delivering exceptional service.
            </p>
            <ul className="space-y-3">
              {keyPoints.map((point) => (
                <li key={point} className="flex items-center gap-3 text-sm text-foreground">
                  <CheckCircle className="size-4 shrink-0 text-primary" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            {mockConversation.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "agent" ? "justify-start" : "justify-end"}`}
              >
                <Card className={`max-w-[85%] py-3 ${
                  msg.role === "agent"
                    ? "bg-muted/80"
                    : "bg-primary/10"
                }`}>
                  <CardContent>
                    {msg.role === "agent" && (
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Bot className="size-3" />
                        Clockee AI
                      </div>
                    )}
                    <p className="text-sm leading-relaxed text-foreground">
                      {msg.message}
                    </p>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
