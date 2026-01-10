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
import {
  Bot,
  Brain,
  Copy,
  Cpu,
  FileText,
  MessageSquare,
  Play,
  Plus,
  Search,
  Settings,
  Shield,
  Wrench,
} from "lucide-react";

export default function AgentsPage() {
  return (
    <div className="p-4 space-y-8">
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
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <Card className="shadow-none">
          <CardHeader className="flex justify-between gap-4">
            <div className="flex flex-col gap-2">
              <CardTitle>Sales Consulting Agent</CardTitle>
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
                <Wrench className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <FileText className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <MessageSquare className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Cpu className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="icon">
                <Play className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Brain className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="icon">
                <Shield className="h-4 w-4" />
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
