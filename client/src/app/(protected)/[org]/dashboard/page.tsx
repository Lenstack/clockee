"use client";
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
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar, Calendar1, CalendarDays, TrendingUp } from "lucide-react";
import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";

export default function Dashboard() {
  const chartData = [{ month: "january", desktop: 1260, mobile: 570 }];

  const chartConfig = {
    desktop: {
      label: "Desktop",
      color: "var(--chart-1)",
    },
    mobile: {
      label: "Mobile",
      color: "var(--chart-2)",
    },
  } satisfies ChartConfig;

  const totalVisitors = chartData[0].desktop + chartData[0].mobile;

  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <div className="py-2">
          <h1 className="text-2xl font-bold">Welcome to Dashboard.</h1>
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
        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Average Revenue per Staff</CardTitle>
            <CardDescription>
              Revenue generated per staff member
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60">
              <ChartContainer
                config={chartConfig}
                className="mx-auto aspect-square w-full"
              >
                <RadialBarChart
                  data={chartData}
                  endAngle={180}
                  innerRadius={80}
                  outerRadius={130}
                >
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <PolarRadiusAxis
                    tick={false}
                    tickLine={false}
                    axisLine={false}
                  >
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                          return (
                            <text
                              x={viewBox.cx}
                              y={viewBox.cy}
                              textAnchor="middle"
                            >
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) - 16}
                                className="fill-foreground text-2xl font-bold"
                              >
                                {totalVisitors.toLocaleString()}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) + 4}
                                className="fill-muted-foreground"
                              >
                                Visitors
                              </tspan>
                            </text>
                          );
                        }
                      }}
                    />
                  </PolarRadiusAxis>
                  <RadialBar
                    dataKey="desktop"
                    stackId="a"
                    cornerRadius={5}
                    fill="var(--color-desktop)"
                    className="stroke-transparent stroke-2"
                  />
                  <RadialBar
                    dataKey="mobile"
                    fill="var(--color-mobile)"
                    stackId="a"
                    cornerRadius={5}
                    className="stroke-transparent stroke-2"
                  />
                </RadialBarChart>
              </ChartContainer>
            </div>
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Revenue per staff up 5.2% this period{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Based on completed bookings in the selected range
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Top Performing Staff</CardTitle>
            <CardDescription>
              Staff members with the highest revenue generated
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Top staff performance improving this month{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Ranked by total revenue generated
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Total Bookings</CardTitle>
            <CardDescription>Total number of bookings made</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Bookings increased 5.2% vs previous period{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Includes AI and manual bookings
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Booking Conversion Rate</CardTitle>
            <CardDescription>
              Percentage of bookings that result in revenue
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Conversion rate trending upward <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Ratio of confirmed bookings to total requests
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none md:col-span-2">
          <CardHeader className="items-center pb-0">
            <CardTitle>Top Performing Services</CardTitle>
            <CardDescription>
              Services with the highest revenue generated
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              High-performing services gaining traction{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Ranked by revenue contribution
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>No-Show Rate</CardTitle>
            <CardDescription>
              Percentage of bookings that do not show up
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              No-show rate decreased compared to last period{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Percentage of missed confirmed bookings
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Bookings by Service</CardTitle>
            <CardDescription>Breakdown of bookings by service</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Booking distribution shifting by service{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Share of total bookings per service
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Conversion Rate Trend</CardTitle>
            <CardDescription>
              Trend of conversion rate over time
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              Conversion trend improving over time{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Historical conversion rate across periods
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>AI vs Manual Booking Share</CardTitle>
            <CardDescription>
              Share of bookings made by AI vs manual
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              AI-driven bookings increasing <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Comparison between AI and manual booking volume
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>No-Shows by Service / Staff</CardTitle>
            <CardDescription>
              Breakdown of no-shows by service and staff
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              No-show patterns identified across teams{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Breakdown by service and assigned staff
            </div>
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-none">
          <CardHeader className="items-center pb-0">
            <CardTitle>Average AI Response Time</CardTitle>
            <CardDescription>
              Average response time for AI bookings
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 pb-0">
            <div className="h-60" />
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium">
              AI response time improving this period{" "}
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="text-muted-foreground">
              Average time from request to AI reply
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
