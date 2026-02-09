import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardFooter,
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
import { ContactDropdown } from "@/containers/contacts/contact-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const ContactsPage = () => {
  const [contacts, setContacts] = useState<entities.Customer[]>([]);

  const getContacts = async () => {
    try {
      const api = await createServerApi("private");
      const { customers } = await api.scheduling.GetCustomers({
        organization_id: "org-1",
      });
      setContacts(customers);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    getContacts();
  }, []);

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search contact..." />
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
        {contacts.map((contact) => (
          <Card key={contact.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{contact.name}</CardTitle>

                <CardDescription>
                  {contact.email ?? "No email provided"}
                </CardDescription>

                <div className="text-xs text-muted-foreground">
                  Phone: {contact.phone ?? "—"}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary">Active</Badge>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View profile</DropdownMenuItem>
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>View appointments</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
