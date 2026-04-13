import { Link } from "react-router";
import { ArrowRight, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const HeaderContainer = () => {
  return (
    <header className="flex items-center justify-between px-8 py-6 lg:px-16">
      <div className="flex items-center gap-12">
        <Link to="/" className="text-xl font-semibold text-foreground">
          <span className="text-xl font-semibold tracking-tight">Clockee</span>
        </Link>

        <NavigationMenu className="hidden lg:flex">
          <NavigationMenuList className="gap-0">
            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent">
                Features
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <ul className="grid w-48 gap-1 p-2">
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Analytics
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Integrations
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Security
                    </NavigationMenuLink>
                  </li>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent">
                Company
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <ul className="grid w-48 gap-1 p-2">
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      About
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Careers
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Blog
                    </NavigationMenuLink>
                  </li>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent">
                Resources
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <ul className="grid w-48 gap-1 p-2">
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Documentation
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Help Center
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Community
                    </NavigationMenuLink>
                  </li>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger className="bg-transparent text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=open]:bg-transparent">
                Contacts
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <ul className="grid w-48 gap-1 p-2">
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Support
                    </NavigationMenuLink>
                  </li>
                  <li>
                    <NavigationMenuLink
                      href="#"
                      className="block rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      Sales
                    </NavigationMenuLink>
                  </li>
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <Link
                to="#"
                className="inline-flex h-9 items-center justify-center px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Pricing
              </Link>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      <div className="flex items-center gap-4">
        <Link
          to={PUBLIC_ROUTES.SIGN_IN}
          className="hidden text-sm text-muted-foreground hover:text-foreground lg:block"
        >
          <Button
            variant="outline"
            className="rounded-full border-border bg-transparent text-foreground hover:bg-accent"
          >
            Connect
            <Fingerprint className="ml-1 size-4" />
          </Button>
        </Link>
        <Button
          variant="outline"
          className="rounded-full border-border bg-transparent text-foreground hover:bg-accent"
        >
          Get Started
          <ArrowRight className="ml-1 size-4" />
        </Button>
      </div>
    </header>
  );
};
