"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import {
  Bot,
  Copy,
  Globe,
  MessageCircle,
  MessageCircleMore,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function AgentsPage() {
  const agents = [
    {
      id: "1",
      name: "Sales Consulting Agent",
      description:
        "Designed to provide sales consulting services. Helps clients identify target markets, develop strategies, and execute campaigns.",
      status: "active",
      channels: ["Web", "WhatsApp", "Instagram", "Messenger"],
      lastActive: "2 min ago",
    },
    {
      id: "2",
      name: "Customer Support Bot",
      description:
        "Handles customer inquiries, resolves common issues, and escalates complex problems to human agents when needed.",
      status: "active",
      channels: ["Web", "WhatsApp"],
      lastActive: "Just now",
    },
    {
      id: "3",
      name: "Lead Qualification Agent",
      description:
        "Qualifies incoming leads by asking targeted questions and scoring prospects based on predefined criteria.",
      status: "inactive",
      channels: ["Web", "Messenger"],
      lastActive: "3 days ago",
    },
    {
      id: "4",
      name: "Onboarding Assistant",
      description:
        "Guides new users through product setup, explains features, and ensures a smooth onboarding experience.",
      status: "active",
      channels: ["Web"],
      lastActive: "5 min ago",
    },
    {
      id: "5",
      name: "Customer Service Agent",
      description:
        "Handles customer inquiries, resolves common issues, and escalates complex problems to human agents when needed.",
      status: "active",
      channels: ["Web", "WhatsApp"],
      lastActive: "Just now",
    },
    {
      id: "6",
      name: "Sales Agent",
      description:
        "Qualifies incoming leads by asking targeted questions and scoring prospects based on predefined criteria.",
      status: "inactive",
      channels: ["Web", "Messenger"],
      lastActive: "3 days ago",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search ai agent..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Plus className="w-4 h-4" />
                Create agent
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Bot className="h-4 w-4" />
                  New
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Copy className="h-4 w-4" />
                  From Template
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
            <CardTitle className="text-sm">Total Agents</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Channels</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {agents.map((agent, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border bg-secondary">
                  <Bot className="h-5 w-5" />
                </div>

                <div className="flex flex-col gap-1">
                  <CardTitle className="text-base leading-none">
                    Lead Qualification Agent
                  </CardTitle>
                </div>
              </div>

              <div className="flex items-center">
                <Switch />
              </div>
            </CardHeader>

            <CardContent className="h-24 space-y-4">
              <CardDescription className="text-sm leading-relaxed line-clamp-2">
                Qualifies incoming leads by asking targeted questions and
                scoring prospects based on predefined criteria.
              </CardDescription>

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Globe className="h-4 w-4" />
                  Web
                </Badge>

                <Badge variant="secondary" className="flex items-center gap-1">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </Badge>

                <Badge variant="secondary" className="flex items-center gap-1">
                  <MessageCircle className="h-4 w-4" />
                  Telegram
                </Badge>
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  <MessageCircleMore className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <Settings className="h-4 w-4" />
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="flex items-center gap-2">
                    <Copy className="h-4 w-4" />
                    Copy
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    variant="destructive"
                    className="flex items-center gap-2"
                  >
                    <Trash className="h-4 w-4" />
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
