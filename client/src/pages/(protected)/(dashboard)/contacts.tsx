import { CustomPagination } from "@/components/custom-pagination";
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
import { Skeleton } from "@/components/ui/skeleton";
import { ContactDropdown } from "@/containers/contacts/contact-dropdown";
import {
  getContacts,
  setContactSearchQuery,
} from "@/stores/(contacts)/contacts.actions";
import { $filteredContacts } from "@/stores/(contacts)/contacts.selectors";
import {
  $contactPagination,
  $contactSearchQuery,
  $contactError,
  $contactLoading,
} from "@/stores/(contacts)/contacts.store";
import { useStore } from "@nanostores/react";
import { CircleAlert, MoreHorizontal, Search, Send } from "lucide-react";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

export const ContactsPage = () => {
  const contacts = useStore($filteredContacts);
  const contactLoading = useStore($contactLoading);
  const contactError = useStore($contactError);
  const contactSearchQuery = useStore($contactSearchQuery);
  const contactPagination = useStore($contactPagination);

  const [searchParams] = useSearchParams();

  const pageParam = Number(searchParams.get("page"));
  const limitParam = Number(searchParams.get("limit"));

  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 20;

  useEffect(() => {
    getContacts({ page, limit });
  }, [page, limit]);

  let contactsContent;
  if (contactLoading) {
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
  } else if (contactError) {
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
    contactsContent = contacts.map((contact) => (
      <Item key={contact.Id} variant="outline" className="bg-card">
        <ItemMedia variant="icon">
          <Send className="w-4 h-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{contact.Name}</ItemTitle>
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
              {contactPagination?.total_rows ?? 0}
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

      <Card className="shadow-none p-4">
        <CardContent className="p-0">
          <CustomPagination
            totalPages={contactPagination?.total_pages ?? 0}
            hasNext={contactPagination?.has_next ?? false}
            hasPrev={contactPagination?.has_prev ?? false}
          />
        </CardContent>
      </Card>
    </div>
  );
};
