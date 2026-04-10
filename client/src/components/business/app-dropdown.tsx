/**
 * App Dropdown
 * 
 * User dropdown menu component.
 * Phase 1: Placeholder implementation - uses mock user data
 * 
 * TODO: Connect to auth store for real user data in Phase 2
 * TODO: Implement real sign out in Phase 2
 */

import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LogOut } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface DropdownItem {
  label: string;
  href: string;
  icon?: ReactNode;
}

interface AppDropdownProps {
  dropdownItems?: DropdownItem[];
}

// TODO: Replace with real user from auth store
const MOCK_USER = {
  name: 'User',
  image: '',
};

export const AppDropdown = ({ dropdownItems = [] }: AppDropdownProps) => {
  // TODO: Replace with useAuth() hook in Phase 2
  // TODO: Implement real sign out mutation
  
  const handleSignOut = () => {
    // TODO: Implement sign out logic in Phase 2
    console.log('Sign out clicked (placeholder)');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Avatar>
            <AvatarImage
              src={MOCK_USER.image || ''}
              alt={MOCK_USER.name || 'User'}
              className="grayscale"
            />
            <AvatarFallback>
              {MOCK_USER.name?.charAt(0).toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="mr-4 mt-4 w-32">
        <DropdownMenuGroup>
          {dropdownItems.map((item) => (
            <DropdownMenuItem key={item.href} asChild>
              <Link to={item.href} className="flex w-full items-center">
                {item.icon && <span className="mr-2">{item.icon}</span>}
                {item.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
