"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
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
import { createApi } from "@/lib/client";
import { Bot, Copy, MoreHorizontal, Plus, Search } from "lucide-react";

export default async function AgentsPage() {
  const api = createApi("server");
  const locationsRes = await api.scheduling.GetAgents({
    organization_id: "org-1",
  });

  const agents = [
    {
      id: "ag-1",
      organization_id: "org-1",

      name: "Scheduling Assistant",
      description: "AI agent that helps users book appointments",

      type: "scheduling",

      model: "gpt-4o-mini",
      provider: "openai",

      is_active: true,

      system_prompt:
        "You are an AI scheduling assistant. Help users book, reschedule, and cancel appointments.",

      tools: {
        appointments: true,
        availability: true,
        services: true,
      },

      metadata: {},

      created_at: "2026-01-10T12:00:00Z",
      updated_at: "2026-01-10T12:00:00Z",
    },
    {
      id: "ag-2",
      organization_id: "org-1",

      name: "Payment Assistant",
      description: "Handles payment questions and follow-ups",

      type: "payments",

      model: "gpt-4o-mini",
      provider: "openai",

      is_active: true,

      system_prompt:
        "You assist customers with payment issues, invoices, and refunds.",

      tools: {
        payments: true,
        invoices: true,
      },

      metadata: {},

      created_at: "2026-01-11T09:00:00Z",
      updated_at: "2026-01-11T09:00:00Z",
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
            <CardDescription className="text-2xl font-semibold">
              {agents.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {agents.filter((a) => a.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Scheduling</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {agents.filter((a) => a.type === "scheduling").length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Payment Agents</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {agents.filter((a) => a.type === "payments").length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {agents.map((agent) => (
          <Card key={agent.id} className="shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{agent.name}</CardTitle>

                <CardDescription>{agent.description}</CardDescription>

                <div className="text-xs text-muted-foreground">
                  Type: {agent.type}
                </div>

                <div className="text-xs text-muted-foreground">
                  Model: {agent.model} · Provider: {agent.provider}
                </div>
              </div>

              <Switch
                checked={agent.is_active}
                aria-label="Toggle agent status"
                onCheckedChange={(checked) => {
                  // TODO: call updateAgentStatus(agent.id, checked)
                  console.log("Agent status:", checked);
                }}
              />
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary" className="capitalize">
                {agent.is_active ? "Active" : "Inactive"}
              </Badge>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View</DropdownMenuItem>
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Test agent</DropdownMenuItem>
                  <DropdownMenuItem>Logs</DropdownMenuItem>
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
