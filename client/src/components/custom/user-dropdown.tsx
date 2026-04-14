import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface UserDropdownProps {
  user: { name: string; email: string; image?: string };
  menuItems?: {
    label: string;
    value: string;
    href?: string;
    icon?: ReactNode;
  }[];
  showSignOut?: boolean;
  onSignOut?: () => void;
}

export const UserDropdown = ({
  user,
  menuItems,
  showSignOut,
  onSignOut,
}: UserDropdownProps) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" className="rounded-full">
            <Avatar>
              <AvatarImage src={user.image} alt={user.name} />
              <AvatarFallback>
                {user.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </Button>
        }
      />
      <DropdownMenuContent className="w-32">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Signed in as {user.name}</DropdownMenuLabel>
          {menuItems?.map((item) => (
            <DropdownMenuItem key={item.value}>
              <Link to={item.href ?? "#"}>
                {item.icon} {item.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {showSignOut && (
            <DropdownMenuItem variant="destructive" onClick={onSignOut}>
              Sign out
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
