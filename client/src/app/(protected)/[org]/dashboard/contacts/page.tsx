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
    {
      id: 3,
      name: "Pedro García",
      phone: "+57 321 010 1012",
      email: "pedro.garcia@example.com",
      address: "Calle 789",
      website: "https://pedrogarcia.com",
      notes: "Pedro es un arquitecto",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 4,
      name: "María Rodríguez",
      phone: "+57 321 010 1013",
      email: "maria.rodriguez@example.com",
      address: "Calle 101",
      website: "https://mariarodriguez.com",
      notes: "María es una abogada",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 5,
      name: "Luisa Pérez",
      phone: "+57 321 010 1014",
      email: "luisa.perez@example.com",
      address: "Calle 202",
      website: "https://luisaperez.com",
      notes: "Luisa es un ingeniero",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 6,
      name: "Ana López",
      phone: "+57 321 010 1015",
      email: "ana.lopez@example.com",
      address: "Calle 303",
      website: "https://analopez.com",
      notes: "Ana es una diseñadora",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 7,
      name: "Juan Pérez",
      phone: "+57 321 010 1016",
      email: "juan.perez@example.com",
      address: "Calle 404",
      website: "https://juanperez.com",
      notes: "Juan es un programador",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 8,
      name: "Pedro López",
      phone: "+57 321 010 1017",
      email: "pedro.lopez@example.com",
      address: "Calle 505",
      website: "https://pedrolopez.com",
      notes: "Pedro es un arquitecto",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 9,
      name: "María Rodríguez",
      phone: "+57 321 010 1018",
      email: "maria.rodriguez@example.com",
      address: "Calle 606",
      website: "https://mariarodriguez.com",
      notes: "María es una escritora",
      channels: ["WhatsApp", "Telegram"],
    },
    {
      id: 10,
      name: "Luisa García",
      phone: "+57 321 010 1019",
      email: "luisa.garcia@example.com",
      address: "Calle 707",
      website: "https://luisagarcia.com",
      notes: "Luisa es una diseñadora",
      channels: ["WhatsApp", "Telegram"],
    },
  ];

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total de contactos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Contactos activos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Contactos inactivos</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Etiquetas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {contacts.map((contact, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-base">{contact.name}</CardTitle>
                  <CardDescription>{contact.notes}</CardDescription>
                </div>
                <Badge variant="secondary">{contact.phone}</Badge>
              </div>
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
