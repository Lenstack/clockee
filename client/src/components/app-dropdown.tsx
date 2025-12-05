"use client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PUBLIC_ROUTES } from "@/constants/routes";
import { useAuthClient } from "@/lib/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";

export const AppDropdown = ({}: {}) => {
  const router = useRouter();
  const auth = useAuthClient();

  const handleSignOut = async () => {
    try {
      await auth.signOut();
      router.push(PUBLIC_ROUTES.SIGN_IN);
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Avatar>
          <AvatarImage src={""} />
          <AvatarFallback>{""}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56 mr-4 mt-4">
        <DropdownMenuLabel>My profile</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Link href="/account">Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Link href="/orgs">Organizations</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleSignOut}>Sign Out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
