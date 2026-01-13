import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="flex justify-end items-center gap-4">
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

      <div className="grid grid-cols-4 gap-2">
        {/* Top row - key metrics */}
        <Card>
          <CardHeader>
            <CardTitle>Average Revenue per Staff</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Performing Staff</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total Bookings</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Booking Conversion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        {/* Full-width section */}
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Top Performing Services</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        {/* Second row */}
        <Card>
          <CardHeader>
            <CardTitle>No-Show Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bookings by Service</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion Rate Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI vs Manual Booking Share</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        {/* Bottom row - wider cards */}
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>No-Shows by Service / Staff</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>

        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Average AI Response Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
