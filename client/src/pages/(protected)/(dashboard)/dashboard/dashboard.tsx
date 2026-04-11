/**
 * Dashboard Main Page
 *
 * Phase 3: Migrated from old/src/pages/(protected)/(dashboard)/dashboard.tsx
 * Main dashboard view with stats and activity feed
 *
 * TODO: Replace with real data from dashboard service
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Calendar,
  Calendar1,
  CalendarDays,
  TrendingUp,
  Users,
  MessageSquare,
  Clock,
  DollarSign,
} from "lucide-react";
import {
  useDashboardStats,
  useDashboardActivity,
} from "@/hooks/use-dashboard-stats";

/**
 * Dashboard main page component
 *
 * Shows overview statistics and recent activity
 */
export const DashboardPage = () => {
  const { stats, isLoading: statsLoading } = useDashboardStats();
  const { activity, isLoading: activityLoading } = useDashboardActivity(5);

  // Mock user session - TODO: Replace with real auth
  const userName = "User";

  return (
    <div className="p-4 space-y-4">
      <div className="flex flex-col md:flex-row justify-between gap-4">
        <div className="py-2">
          <h1 className="text-xl font-bold capitalize">
            Welcome {userName} to Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Explore your organization's data and insights
          </p>
        </div>

        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button variant="outline" className="pl-2">
                <Calendar />
                Choose Range
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Calendar1 className="h-4 w-4" />
                  Last 1 Day
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CalendarDays className="h-4 w-4" />
                  Last 7 Days
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CalendarDays className="h-4 w-4" />
                  Last 1 Month
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CalendarDays className="h-4 w-4" />
                  Last 3 Months
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Conversations
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? "..." : (stats?.totalConversations ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {statsLoading ? "Loading..." : "+20% from last month"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Agents</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? "..." : (stats?.activeAgents ?? 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {statsLoading ? "Loading..." : "+2 new this week"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Avg Response Time
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? "..." : `${stats?.avgResponseTime ?? 0}m`}
            </div>
            <p className="text-xs text-muted-foreground">
              {statsLoading ? "Loading..." : "-15% improvement"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading
                ? "..."
                : `$${stats?.revenue?.toFixed(2) ?? "0.00"}`}
            </div>
            <p className="text-xs text-muted-foreground">
              {statsLoading ? "Loading..." : "+12% from last month"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Latest updates from your organization
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activityLoading ? (
              <div className="text-center text-muted-foreground">
                Loading...
              </div>
            ) : (
              <ul className="space-y-4">
                {activity.map((item) => (
                  <li key={item.id} className="flex items-start gap-3">
                    <div className="h-2 w-2 mt-2 rounded-full bg-primary" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Performance Overview</CardTitle>
            <CardDescription>Key metrics and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60 flex items-center justify-center">
              <TrendingUp className="h-16 w-16 text-muted-foreground/20" />
              <p className="text-sm text-muted-foreground">
                Chart placeholder - integrate with analytics
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
