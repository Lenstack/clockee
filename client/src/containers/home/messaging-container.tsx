import { Badge } from "@/components/ui/badge";

const channels = [
  { name: "WhatsApp", color: "bg-green-500/10 text-green-600 border-green-500/20" },
  { name: "Telegram", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
  { name: "Instagram", color: "bg-pink-500/10 text-pink-600 border-pink-500/20" },
  { name: "Messenger", color: "bg-violet-500/10 text-violet-600 border-violet-500/20" },
];

const stats = [
  { value: "4+", label: "channels" },
  { value: "Real-time", label: "sync" },
  { value: "AI-assisted", label: "responses" },
];

export const MessagingContainer = () => {
  return (
    <section className="bg-muted/50 px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {channels.map((channel) => (
                <Badge
                  key={channel.name}
                  variant="outline"
                  className={`rounded-full px-3 py-1 text-sm ${channel.color}`}
                >
                  {channel.name}
                </Badge>
              ))}
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
              Meet Your Customers Where They Are
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
              One unified inbox for every channel. No more switching between apps.
            </p>
            <div className="flex flex-wrap gap-8 border-t border-border pt-6">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <div className="text-xl font-bold text-foreground">{stat.value}</div>
                  <div className="text-sm text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-background via-background to-muted p-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-border/50 pb-3">
                <div className="size-2 rounded-full bg-green-500" />
                <span className="text-xs font-medium text-muted-foreground">Connected channels</span>
              </div>
              {channels.map((channel, i) => (
                <div
                  key={channel.name}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className={`size-2 rounded-full ${
                      i === 0 ? "bg-green-500" : i === 1 ? "bg-blue-500" : i === 2 ? "bg-pink-500" : "bg-violet-500"
                    }`} />
                    <span className="text-sm font-medium text-foreground">{channel.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="size-1.5 rounded-full bg-green-500" />
                    <span className="text-xs text-muted-foreground">Active</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
