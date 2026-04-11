/**
 * Agents Page
 *
 * Phase 3: Migrated from old/src/pages/(protected)/(dashboard)/agents.tsx
 * Agents list and management page
 *
 * TODO: Replace with real data and actions
 */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useAgents } from "@/hooks/use-agents";
import {
  Bot,
  CircleAlert,
  CloudAlert,
  CloudCheck,
  MoreHorizontal,
  RefreshCcw,
  Search,
} from "lucide-react";

/**
 * Agents page component
 *
 * Displays list of AI agents with filtering and actions
 */
export const AgentsPage = () => {
  const {
    data: agents,
    isLoading,
    error,
    refresh,
    searchQuery,
    setSearchQuery,
  } = useAgents();

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  if (error) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-2 text-red-500">
          <CircleAlert className="h-5 w-5" />
          <p>Error loading agents: {error.message}</p>
        </div>
        <Button onClick={refresh} variant="outline" className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Agents</h1>
          <p className="text-sm text-muted-foreground">
            Manage your AI agents and their configurations
          </p>
        </div>
        <Button onClick={refresh} variant="outline" size="icon">
          <RefreshCcw
            className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      {/* Search */}
      <div className="max-w-sm">
        <InputGroup>
          <InputGroupAddon>
            <Search className="h-4 w-4" />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search agents..."
            value={searchQuery}
            onChange={handleSearch}
          />
        </InputGroup>
      </div>

      {/* Agents List */}
      <div className="grid grid-cols-1 gap-4">
        {isLoading ? (
          // Loading skeletons
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))
        ) : agents.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No agents found. Create your first AI agent to get started.</p>
            </CardContent>
          </Card>
        ) : (
          agents.map((agent) => (
            <Item key={agent.id} variant="outline" className="bg-card">
              <ItemMedia variant="icon">
                <Bot className="w-6 h-6" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{agent.name}</ItemTitle>
                <ItemDescription>
                  {agent.type === "custom" ? "Custom Agent" : "Template Agent"}{" "}
                  • Created {new Date(agent.createdAt).toLocaleDateString()}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <div className="flex items-center gap-2">
                  {agent.status === "active" ? (
                    <Badge
                      variant="secondary"
                      className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300"
                    >
                      <CloudCheck className="w-3 h-3 mr-1" />
                      Active
                    </Badge>
                  ) : agent.status === "inactive" ? (
                    <Badge
                      variant="secondary"
                      className="bg-gray-50 text-gray-700 dark:bg-gray-950 dark:text-gray-300"
                    >
                      <CloudAlert className="w-3 h-3 mr-1" />
                      Inactive
                    </Badge>
                  ) : (
                    <Badge
                      variant="secondary"
                      className="bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                    >
                      <CircleAlert className="w-3 h-3 mr-1" />
                      Pending
                    </Badge>
                  )}
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </div>
              </ItemActions>
            </Item>
          ))
        )}
      </div>
    </div>
  );
};

/**
 * Agent Detail Page
 *
 * Shows single agent details
 */
export const AgentPage = () => {
  // TODO: Implement agent detail view with params
  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Agent Details</h1>
      <Card>
        <CardHeader>
          <CardTitle>Agent Configuration</CardTitle>
          <CardDescription>View and edit agent settings</CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          Agent detail page placeholder - implement with agent ID parameter
        </CardContent>
      </Card>
    </div>
  );
};

export default AgentsPage;
