import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { ContactDropdown } from "@/containers/contacts/contact-dropdown";
import {
  getContacts,
  setContactSearchQuery,
} from "@/stores/(contacts)/contacts.actions";
import { $filteredContacts } from "@/stores/(contacts)/contacts.selectors";
import {
  $contactSearchQuery,
  $contactsError,
  $contactsLoading,
} from "@/stores/(contacts)/contacts.store";
import { useStore } from "@nanostores/react";
import { CircleAlert, MoreHorizontal, Search, Send } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

export const ContactsPage = () => {
  const contacts = useStore($filteredContacts);
  const contactsLoading = useStore($contactsLoading);
  const contactsError = useStore($contactsError);
  const contactSearchQuery = useStore($contactSearchQuery);

  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") || 1);
  const limit = Number(searchParams.get("limit") || 10);

  const pagination = {
    page,
    limit,
  };

  useEffect(() => {
    getContacts({ page, limit });
  }, [pagination.page, pagination.limit]);

  let contactsContent;
  if (contactsLoading) {
    contactsContent = Array.from({ length: 10 }).map((_, key) => (
      <Item key={key} variant="outline" className="bg-card">
        <ItemMedia>
          <Skeleton className="size-8" />
        </ItemMedia>
        <ItemContent className="grid gap-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
        </ItemContent>
      </Item>
    ));
  } else if (contactsError) {
    contactsContent = (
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
  } else if (!contacts || contacts.length === 0) {
    contactsContent = (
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
  } else {
    contactsContent = contacts.map((contact, key) => (
      <Item key={key} variant="outline" className="bg-card">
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
    ));
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput
            placeholder="Search contact..."
            value={contactSearchQuery}
            onChange={(e) => setContactSearchQuery(e.target.value)}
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
              {contacts.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Email</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">With Phone</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {contacts.length}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {contactsContent}
      </div>

      <Card className="shadow-none">
        <CardContent>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" />
              </PaginationItem>
              <PaginationItem>
                <PaginationLink href="#"></PaginationLink>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="#" />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </CardContent>
      </Card>
    </div>
  );
};
