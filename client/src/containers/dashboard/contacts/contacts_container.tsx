import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { entities } from "@/generated/client";

export function ContactsContainer({
  contacts,
}: {
  contacts: entities.Customer[];
}) {
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-2">
        <Input
          placeholder="Search..."
          className="h-10 w-full max-w-sm rounded-md"
        />
        <Button className="h-10 w-28 rounded-md">Create Contact</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {contacts &&
          contacts.map((contact) => (
            <Card key={contact.id} className="shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <CardTitle>{contact.id}</CardTitle>
                  <CardDescription>{contact.id}</CardDescription>
                </div>

                <div className="space-y-2"></div>
              </CardHeader>

              <CardFooter className="flex justify-between border-t pt-3"></CardFooter>
            </Card>
          ))}
      </div>
    </div>
  );
}
