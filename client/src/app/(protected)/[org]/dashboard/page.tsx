import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Calendar, Calendar1, CalendarDays } from "lucide-react";

export default async function Dashboard({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <div className="py-2">
          <h1 className="text-2xl font-bold">Welcome to {org}.</h1>
          <p className="text-sm text-muted-foreground">
            Explore your organization's data and insights.
          </p>
        </div>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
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

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        <Card>
          <CardHeader>
            <CardTitle>Average Revenue per Staff</CardTitle>
            <CardDescription>
              Revenue generated per staff member
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Performing Staff</CardTitle>
            <CardDescription>
              Staff members with the highest revenue generated
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total Bookings</CardTitle>
            <CardDescription>Total number of bookings made</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Booking Conversion Rate</CardTitle>
            <CardDescription>
              Percentage of bookings that result in revenue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        {/* Full-width section */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Top Performing Services</CardTitle>
            <CardDescription>
              Services with the highest revenue generated
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        {/* Second row */}
        <Card>
          <CardHeader>
            <CardTitle>No-Show Rate</CardTitle>
            <CardDescription>
              Percentage of bookings that do not show up
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bookings by Service</CardTitle>
            <CardDescription>Breakdown of bookings by service</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion Rate Trend</CardTitle>
            <CardDescription>
              Trend of conversion rate over time
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI vs Manual Booking Share</CardTitle>
            <CardDescription>
              Share of bookings made by AI vs manual
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        {/* Bottom row - wider cards */}
        <Card>
          <CardHeader>
            <CardTitle>No-Shows by Service / Staff</CardTitle>
            <CardDescription>
              Breakdown of no-shows by service and staff
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Average AI Response Time</CardTitle>
            <CardDescription>
              Average response time for AI bookings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-60"></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
