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
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { languageMap } from "@/constants/languages";
import { AgentDropdown } from "@/containers/agents/agent-dropdown";
import type { entities } from "@/generated/client";
import { useInfiniteGetAgents } from "@/hooks/use-agents";
import {
  Bot,
  CircleAlert,
  MoreHorizontal,
  RefreshCcw,
  Search,
} from "lucide-react";

export const AgentsPage = () => {
  const {
    data: resAgents,
    fetchNextPage: fetchNextPageAgents,
    hasNextPage: hasNextPageAgents,
    isFetchingNextPage: isFetchingNextPageAgents,
    isLoading: isLoadingAgents,
    isError: isErrorAgents,
  } = useInfiniteGetAgents(20);

  const agents = resAgents?.pages.flatMap((resAgent) => resAgent.items) ?? [];

  const renderContactItem = (agent: entities.Agent) => (
    <Card className="shadow-none">
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle className="text-base">{agent.Name}</CardTitle>
          <CardDescription>{agent.Description}</CardDescription>
        </div>
        <Switch aria-label="Toggle agent status" checked={agent.IsEnabled} />
      </CardHeader>
      <CardContent>
        <div className="flex gap-2">
          {agents &&
            agent.AdditionalLanguages.map((language, index) => {
              const currentLanguage = languageMap.get(language.toUpperCase());
              return (
                <Badge key={index} variant="secondary" className="capitalize">
                  <span className="flex items-center gap-1">
                    <span>{currentLanguage?.flag}</span>
                    <span>{currentLanguage?.label}</span>
                  </span>
                </Badge>
              );
            })}
        </div>
      </CardContent>
      <CardFooter className="flex justify-between items-center border-t">
        <div className="flex gap-2">
          {agents &&
            agent.Tools.map((tool, index) => (
              <Badge key={index} variant="secondary" className="capitalize">
                {tool}
              </Badge>
            ))}
        </div>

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
            <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardFooter>
    </Card>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Bot className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No agents</ItemTitle>
        <ItemDescription>You currently have no agents.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading agents</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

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
          <AgentDropdown />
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
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Scheduling</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Payment Agents</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {isLoadingAgents
          ? renderSkeleton()
          : isErrorAgents
            ? renderError()
            : agents?.length === 0
              ? renderEmpty()
              : agents.map((agent) => renderContactItem(agent))}
      </div>
      {hasNextPageAgents && (
        <div className="flex justify-center items-center">
          <Button
            onClick={() => fetchNextPageAgents()}
            disabled={isFetchingNextPageAgents}
            variant="outline"
            size="icon-lg"
            className="rounded-full"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageAgents ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      )}
    </div>
  );
};
