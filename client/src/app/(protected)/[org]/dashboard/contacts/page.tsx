import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
  CardContent,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  CloudDownload,
  CloudUpload,
  Contact,
  Globe,
  MessageCircle,
  MoreHorizontal,
  PhoneCall,
  Plus,
  Search,
  Settings,
  Trash,
} from "lucide-react";

export default function ContactsPage() {
  const contacts = [
    {
      id: 1,
      name: "Juan Pérez",
      phone: "+57 321 010 1010",
      email: "juan.perez@example.com",
      address: "Calle 123",
      website: "https://juanperez.com",
      notes: "Juan es un ingeniero de software",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 2,
      name: "Ana López",
      phone: "+57 321 010 1011",
      email: "ana.lopez@example.com",
      address: "Calle 456",
      website: "https://analopez.com",
      notes: "Ana es una diseñadora gráfica",
      channels: ["WhatsApp", "Telegram"],
    },
  ];

  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search contact..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create contact
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Contact className="h-4 w-4" />
                  New
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CloudUpload className="h-4 w-4" />
                  Import
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CloudDownload className="h-4 w-4" />
                  Export
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {contacts.map((contact, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader>
              <CardTitle>{contact.name}</CardTitle>
              <CardDescription>{contact.notes}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1">
                {contact.channels &&
                  contact.channels.map((channel, index) => (
                    <Badge
                      variant="secondary"
                      className="flex items-center gap-1"
                      key={index}
                    >
                      <Globe className="h-4 w-4" />
                      {channel}
                    </Badge>
                  ))}
              </div>
            </CardContent>
            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  <PhoneCall className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <MessageCircle className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <Settings className="h-4 w-4" />
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    variant="destructive"
                    className="flex items-center gap-2"
                  >
                    <Trash className="h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
