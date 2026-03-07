import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useSession } from "@/contexts/session-context";
import { createServerApi } from "@/lib/api";
import { $auth, clearAuth } from "@/stores/(auth)/auth";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";

export const AppDropdown = ({
  dropdownItems = [],
}: {
  dropdownItems?: { label: string; href: string; icon?: ReactNode }[];
}) => {
  const { session } = useSession();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    const api = await createServerApi("private");

    try {
      const auth = $auth.get();
      if (!auth) throw new Error("No auth state");

      const response = await api.authentication.SignOut({
        access_token: auth.accessToken,
        refresh_token: auth.refreshToken,
      });

      if (response.code === 200) {
        clearAuth();
        navigate(PUBLIC_ROUTES.SIGN_IN);
      }
    } catch (error) {
      console.error("Error signing out:", error);
      return null;
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Avatar>
            <AvatarImage
              src={session?.user?.image || ""}
              alt={session?.user?.name || "User"}
              className="grayscale"
            />
            <AvatarFallback>
              {session?.user?.name?.charAt(0) || "U"}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-32 mr-4 mt-4">
        <DropdownMenuGroup>
          {dropdownItems?.map((item) => (
            <DropdownMenuItem key={item.href}>
              {item.icon && item.icon}
              <Link to={item.href}>{item.label}</Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
