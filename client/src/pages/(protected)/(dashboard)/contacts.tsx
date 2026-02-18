import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { ContactDropdown } from "@/containers/contacts/contact-dropdown";
import type { entities } from "@/generated/client";
import { useInfiniteGetContacts } from "@/hooks/use-contacts";
import {
  CircleAlert,
  MoreHorizontal,
  RefreshCcw,
  Search,
  Send,
} from "lucide-react";
import { useSearchParams } from "react-router";

export const ContactsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const limit = Number(searchParams.get("limit") ?? 20);
  const search = searchParams.get("search") ?? "";

  const {
    data: resContacts,
    fetchNextPage: fetchNextPageContacts,
    hasNextPage: hasNextPageContacts,
    isFetchingNextPage: isFetchingNextPageContacts,
    isLoading: isLoadingContacts,
    isError: isErrorContacts,
  } = useInfiniteGetContacts(limit, search);

  const contacts =
    resContacts?.pages.flatMap((resContact) => resContact.items) ?? [];

  const handleSearchChange = (value: string) => {
    setSearchParams({
      search: value,
      limit: String(limit),
    });
  };

  const renderContactItem = (contact: entities.Customer) => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{contact.Name.slice(0, 20)}</ItemTitle>
        <ItemDescription>{contact.Email}</ItemDescription>
        <ItemDescription>{contact.Phone}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon-sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>View profile</DropdownMenuItem>
            <DropdownMenuItem>Edit</DropdownMenuItem>
            <DropdownMenuItem>View appointments</DropdownMenuItem>
            <DropdownMenuItem variant="destructive">Archive</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <Send className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No contacts</ItemTitle>
        <ItemDescription>You currently have no contacts.</ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="bg-card">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading contacts</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput
            placeholder="Search contact..."
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <ContactDropdown />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Contacts</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Email</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.filter((c) => c.Email).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Phone</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.filter((c) => c.Phone).length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
        {isLoadingContacts
          ? renderSkeleton()
          : isErrorContacts
            ? renderError()
            : contacts?.length === 0
              ? renderEmpty()
              : contacts.map((contact) => renderContactItem(contact))}
      </div>
      {hasNextPageContacts && (
        <div className="flex justify-center items-center">
          <Button
            onClick={() => fetchNextPageContacts()}
            disabled={isFetchingNextPageContacts}
            variant="outline"
            className="flex items-center gap-2 transition-all duration-200"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageContacts ? "animate-spin" : ""}`}
            />
            <span className="transition-opacity duration-200">
              {isFetchingNextPageContacts ? "Loading..." : "Load more"}
            </span>
          </Button>
        </div>
      )}
    </div>
  );
};
