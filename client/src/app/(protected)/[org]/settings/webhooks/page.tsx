import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
  CardContent,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Search, Plus, MoreHorizontal, Copy, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

export default function WebhooksPage() {
  const webhooks = [
    {
      id: "1",
      prefix: "whsec_",
      name: "Webhook 1",
      url: "https://example.com/webhook1",
      secret: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: false,
      events: ["user.created", "user.updated"],
      lastTriggeredAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "2",
      prefix: "whsec_",
      name: "Webhook 2",
      url: "https://example.com/webhook2",
      secret: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: false,
      events: ["user.created", "user.updated"],
      lastTriggeredAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "3",
      prefix: "whsec_",
      name: "Webhook 3",
      url: "https://example.com/webhook3",
      secret: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: true,
      events: ["user.created", "user.updated"],
      lastTriggeredAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "4",
      prefix: "whsec_",
      name: "Webhook 4",
      url: "https://example.com/webhook4",
      secret: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: true,
      events: ["user.created", "user.updated", "booking.created"],
      lastTriggeredAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
  ];
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search webhook..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create Webhook
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Plus className="h-4 w-4" />
                  New
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Webhooks</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {webhooks.length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {webhooks.filter((w) => w.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {webhooks.filter((w) => !w.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Expired</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {
                webhooks.filter(
                  (w) => w.expiresAt && new Date(w.expiresAt) < new Date(),
                ).length
              }
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {webhooks.map((webhook) => (
          <Card key={webhook.id} className="shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{webhook.name}</CardTitle>
                <CardDescription>{webhook.url}</CardDescription>
              </div>
              <Switch
                checked={webhook.isActive}
                aria-label="Toggle webhook status"
              />
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-start justify-between space-y-2">
                <InputGroup>
                  <InputGroupInput
                    placeholder={`${webhook.prefix}${webhook.secret.substring(0, 7)}...`}
                    readOnly
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      aria-label="copy"
                      title="copy"
                      size="icon-xs"
                    >
                      {false ? <Check /> : <Copy />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                {webhook.events.slice(0, 2).map((event) => (
                  <Badge key={event} variant="outline" className="capitalize">
                    {event}
                  </Badge>
                ))}
                {webhook.events.length > 2 && (
                  <Badge variant="outline" className="capitalize">
                    +{webhook.events.length - 2} more
                  </Badge>
                )}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Regenerate</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
