/**
 * Home Header Container
 * 
 * Phase 3/8: Header for landing page
 * Placeholder implementation
 */

import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { useNavigate } from "react-router";

/**
 * Home header component
 * 
 * @returns Header JSX
 */
export function HomeHeader() {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <a href="/" className="font-bold text-xl">
            Clockee
          </a>
          <nav className="hidden md:flex gap-6">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground">
              Features
            </a>
            <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground">
              Pricing
            </a>
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground">
              About
            </a>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate("/auth/sign-in")}>
            Sign In
          </Button>
          <Button onClick={() => navigate("/auth/sign-up")}>
            Get Started
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
