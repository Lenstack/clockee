import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { AgentDropdown } from "@/containers/agents/agent-dropdown";
import type { entities } from "@/generated/client";
import { useInfiniteGetAgents } from "@/hooks/use-agents";
import { useSearchParam } from "@/hooks/use-search-param";
import {
  Bot,
  CircleAlert,
  CloudAlert,
  CloudCheck,
  MoreHorizontal,
  RefreshCcw,
  Search,
} from "lucide-react";
import { Link } from "react-router";

export const AgentsPage = () => {
  const { searchValue, onSearchValueChange, debouncedValue } = useSearchParam({
    paramKey: "search",
  });

  const {
    data: resAgents,
    fetchNextPage: fetchNextPageAgents,
    hasNextPage: hasNextPageAgents,
    isFetchingNextPage: isFetchingNextPageAgents,
    isLoading: isLoadingAgents,
    isError: isErrorAgents,
  } = useInfiniteGetAgents(20, debouncedValue);

  const agents = resAgents?.pages.flatMap((resAgent) => resAgent.items) ?? [];

  const renderContactItem = (agent: entities.Agent) => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Bot className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{agent.Name}</ItemTitle>
        <ItemDescription>{agent.Description}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <div className="flex items-center gap-4">
          {agent.IsConfigured ? (
            <Badge
              variant="secondary"
              className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
            >
              <CloudCheck data-icon="inline-start" className="w-4 h-4" />
              <span>Ready</span>
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className="bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
            >
              <CloudAlert data-icon="inline-start" className="w-4 h-4" />
              <span>Setup</span>
            </Badge>
          )}
          <Switch aria-label="Toggle agent status" checked={agent.IsEnabled} />
          <Link to={agent.Id}>
            <Button variant="secondary" size="icon-sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </ItemActions>
    </Item>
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
          <InputGroupInput
            placeholder="Search ai agent..."
            value={searchValue}
            onChange={(e) => onSearchValueChange(e.target.value)}
          />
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

      <div className="grid grid-cols-1 gap-2">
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
