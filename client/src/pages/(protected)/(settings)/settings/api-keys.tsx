/**
 * API Keys Page
 * 
 * Phase 4 Task P4-T01: Migrate settings pages
 * Migrated from: /old/src/pages/(protected)/(settings)/api-keys.tsx
 */

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Search, Plus, MoreHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/business/copy-button";

export const ApiKeysPage = () => {
  const apiKeys = [
    {
      id: "1",
      prefix: "api-key-",
      name: "API Key 1",
      description: "This is a description for API Key 1",
      key: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: false,
      permissions: ["read", "write"],
      lastUsedAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "2",
      prefix: "api-key-",
      name: "API Key 2",
      description: "This is a description for API Key 2",
      key: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: false,
      permissions: ["read", "write"],
      lastUsedAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "3",
      prefix: "api-key-",
      name: "API Key 3",
      description: "This is a description for API Key 3",
      key: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: true,
      permissions: ["read", "write"],
      lastUsedAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
    {
      id: "4",
      prefix: "api-key-",
      name: "API Key 4",
      description: "This is a description for API Key 4",
      key: "f933651e-1340-46b3-8a77-cf089430d31f",
      isActive: true,
      permissions: ["read", "write", "booking"],
      lastUsedAt: "2023-01-01",
      expiresAt: "2023-01-01",
      createdAt: "2023-01-01",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search API key..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create API Key
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Plus className="h-4 w-4" />
                  New
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total API Keys</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {apiKeys.length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {apiKeys.filter((k) => k.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {apiKeys.filter((k) => !k.isActive).length}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Expired</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {
                apiKeys.filter(
                  (k) => k.expiresAt && new Date(k.expiresAt) < new Date(),
                ).length
              }
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {apiKeys.map((apiKey, key) => (
          <Card key={key} className="shadow-none">
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="text-base">{apiKey.name}</CardTitle>
                <div className="flex items-center gap-4">
                  <CardDescription className="text-sm">
                    {apiKey.key.substring(0, 12)}...
                    {apiKey.key.substring(apiKey.key.length - 12)}...
                  </CardDescription>
                  {apiKey.expiresAt && <CopyButton value={apiKey.key} />}
                </div>
              </div>
            </CardHeader>
            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                {apiKey.permissions.slice(0, 2).map((perm) => (
                  <Badge key={perm} variant="outline">
                    {perm}
                  </Badge>
                ))}
                {apiKey.permissions.length > 2 && (
                  <Badge variant="outline" className="capitalize">
                    +{apiKey.permissions.length - 2} more
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {apiKey.permissions.length <= 2 && (
                  <Badge variant="secondary" className="capitalize">
                    {apiKey.createdAt}
                  </Badge>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="icon">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem>Rotate</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive">
                      Revoke
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
