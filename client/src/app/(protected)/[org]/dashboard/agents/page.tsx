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
import { entities } from "@/generated/client";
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
  Trash2,
} from "lucide-react";

export default function AgentsPage() {
  const agents: entities.Agent[] = [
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
        <Card className="shadow-none">
          <CardHeader className="border-b flex justify-between gap-4">
            <div className="flex gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary border">
                <Bot className="h-5 w-5" />
              </div>
              <div className="">
                <CardTitle>Lead Qualification Agent</CardTitle>
                <span className="h-2 w-2 rounded-full bg-primary" />
              </div>
            </div>
            <div className="flex sm:justify-end">
              <Switch />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <CardDescription>
                Qualifies incoming leads by asking targeted questions and
                scoring prospects based on predefined criteria.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                <Globe className="h-4 w-4" />
                Web
              </Badge>
              <Badge variant="secondary">
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </Badge>
              <Badge variant="secondary">
                <MessageCircle className="h-4 w-4" />
                Telegram
              </Badge>
            </div>
          </CardContent>
          <CardFooter className="border-t flex gap-4 justify-between text-muted-foreground">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="icon">
                <MessageCircleMore className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>
                    <Copy className="h-4 w-4" />
                    Copy
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    <Trash className="h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
