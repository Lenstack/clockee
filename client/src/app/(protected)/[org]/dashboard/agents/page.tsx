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
import { entities } from "@/generated/client";
import {
  Bot,
  Copy,
  MessageCircleMore,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function AgentsPage() {
  const agents: entities.Agent[] = [
    {
      id: "1",
      name: "Agent 1",
      description: "This is a description",
      status: "active",
    },
    {
      id: "2",
      name: "Agent 2",
      description: "This is another description",
      status: "inactive",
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
          <CardHeader className="flex justify-between gap-4">
            <div className="flex flex-col gap-6">
              <CardTitle>Sales Consulting Agent</CardTitle>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="default">Web</Badge>
                <Badge variant="secondary">Whatsapp</Badge>
                <Badge variant="secondary">Instagram</Badge>
                <Badge variant="secondary">Messenger</Badge>
              </div>
              <CardDescription className="max-w-prose">
                This agent is designed to provide sales consulting services to
                clients. It can help clients identify their target market,
                develop a sales strategy, and execute sales campaigns.
              </CardDescription>
            </div>

            <div className="flex sm:justify-end">
              <Switch />
            </div>
          </CardHeader>

          <CardFooter className="flex gap-4 justify-between text-muted-foreground">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="icon">
                <Copy className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Trash className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="icon">
                <MessageCircleMore className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
