import { Link } from "react-router";
import { ArrowRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { AppLogo } from "@/components/custom/app-logo";
import {
  Calendar,
  Bot,
  MessageSquare,
  CreditCard,
  Settings,
  BarChart3,
  BookOpen,
  HelpCircle,
  Newspaper,
} from "lucide-react";

const features = [
  { title: "Smart Scheduling", description: "Appointments, recurring patterns, and booking pages", icon: Calendar },
  { title: "AI Agents", description: "Gemini-powered assistants for bookings and analytics", icon: Bot },
  { title: "Messaging", description: "WhatsApp, Telegram, Instagram, and Messenger", icon: MessageSquare },
  { title: "Payments", description: "Stripe integration for subscriptions and invoices", icon: CreditCard },
  { title: "Team Management", description: "Roles, permissions, staff pools, and schedules", icon: Settings },
  { title: "Analytics", description: "Real-time booking, revenue, and performance insights", icon: BarChart3 },
];

const resources = [
  { title: "Documentation", description: "Guides and API reference", icon: BookOpen },
  { title: "Help Center", description: "FAQs and support articles", icon: HelpCircle },
  { title: "Blog", description: "Tips, updates, and best practices", icon: Newspaper },
];

export const HeaderContainer = () => {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <AppLogo />

          <NavigationMenu className="hidden lg:flex">
            <NavigationMenuList className="gap-0">
              <NavigationMenuItem>
                <NavigationMenuTrigger className="bg-transparent text-sm text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent data-[state=open]:text-foreground">
                  Features
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-[420px] grid-cols-2 gap-1 p-2">
                    {features.map((feature) => (
                      <li key={feature.title}>
                        <NavigationMenuLink
                          href="#features"
                          className="flex items-start gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                        >
                          <feature.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                          <div>
                            <div className="font-medium text-foreground">{feature.title}</div>
                            <div className="text-xs text-muted-foreground">{feature.description}</div>
                          </div>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <Link
                  to="#pricing"
                  className="inline-flex h-9 items-center justify-center px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Pricing
                </Link>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger className="bg-transparent text-sm text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent data-[state=open]:text-foreground">
                  Resources
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <ul className="grid w-56 gap-1 p-2">
                    {resources.map((resource) => (
                      <li key={resource.title}>
                        <NavigationMenuLink
                          href="#"
                          className="flex items-start gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-accent"
                        >
                          <resource.icon className="mt-0.5 size-4 shrink-0 text-primary" />
                          <div>
                            <div className="font-medium text-foreground">{resource.title}</div>
                            <div className="text-xs text-muted-foreground">{resource.description}</div>
                          </div>
                        </NavigationMenuLink>
                      </li>
                    ))}
                  </ul>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <Link
                  to="#"
                  className="inline-flex h-9 items-center justify-center px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
                >
                  Contact
                </Link>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            to={PUBLIC_ROUTES.SIGN_IN}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Sign In
          </Link>
          <Link to={PUBLIC_ROUTES.SIGN_UP}>
            <Button className="rounded-full">
              Start Free Trial
              <ArrowRight className="ml-1 size-4" />
            </Button>
          </Link>
        </div>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="lg:hidden">
              <Menu />
              <span className="sr-only">Toggle menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>
                <AppLogo />
              </SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-4 px-6 pt-4">
              <Link to="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground">
                Features
              </Link>
              <Link to="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground">
                Pricing
              </Link>
              <Link to="#" className="text-sm font-medium text-muted-foreground hover:text-foreground">
                Resources
              </Link>
              <Link to="#" className="text-sm font-medium text-muted-foreground hover:text-foreground">
                Contact
              </Link>
              <div className="my-2 h-px bg-border" />
              <Link to={PUBLIC_ROUTES.SIGN_IN} className="text-sm font-medium text-muted-foreground hover:text-foreground">
                Sign In
              </Link>
              <Link to={PUBLIC_ROUTES.SIGN_UP}>
                <Button className="w-full rounded-full">
                  Start Free Trial
                  <ArrowRight className="ml-1 size-4" />
                </Button>
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
};
