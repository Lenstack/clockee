import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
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
  Contact,
  Globe,
  MessageCircle,
  MoreHorizontal,
  PhoneCall,
  Plus,
  Search,
  Settings,
  Trash,
  UserCheck,
  Bell,
  Calendar,
  Clock,
  User,
} from "lucide-react";

export default function WaitlistPage() {
  const waitlistEntries = [
    {
      id: 1,
      customerName: "María López",
      customerEmail: "maria.lopez@email.com",
      customerPhone: "+57 310 123 4567",
      service: "Masaje relajante",
      preferredDate: "2026-01-20",
      preferredTimeStart: "09:00",
      preferredTimeEnd: "11:00",
      preferredStaff: "Laura Gómez",
      notes: "Muy estresada, necesita relajación profunda",
      notified: false,
      priority: 2,
    },
    {
      id: 2,
      customerName: "Pedro Sánchez",
      customerEmail: "pedro@email.com",
      customerPhone: "+57 311 234 5678",
      service: "Masaje terapéutico",
      preferredDate: "2026-01-22",
      preferredTimeStart: "14:00",
      preferredTimeEnd: "16:00",
      preferredStaff: "John Doe",
      notes: "Dolor de espalda crónico",
      notified: true,
      priority: 1,
    },
    {
      id: 3,
      customerName: "Juliana Castro",
      customerEmail: "juliana@email.com",
      customerPhone: "+57 312 345 6789",
      service: "Masaje relajante",
      preferredDate: "2026-01-25",
      preferredTimeStart: "10:00",
      preferredTimeEnd: "12:00",
      preferredStaff: null,
      notes: "",
      notified: false,
      priority: 0,
    },
    {
      id: 4,
      customerName: "Diego Morales",
      customerEmail: "diego@email.com",
      customerPhone: "+57 313 456 7890",
      service: "Masaje terapéutico",
      preferredDate: "2026-01-18",
      preferredTimeStart: "15:00",
      preferredTimeEnd: "17:00",
      preferredStaff: "Jane Smith",
      notes: "Lesión deportiva reciente",
      notified: false,
      priority: 1,
    },
    {
      id: 5,
      customerName: "Camila Rivera",
      customerEmail: "camila@email.com",
      customerPhone: "+57 314 567 8901",
      service: "Masaje relajante",
      preferredDate: "2026-01-30",
      preferredTimeStart: "11:00",
      preferredTimeEnd: "13:00",
      preferredStaff: "Laura Gómez",
      notes: "Lesión deportiva reciente",
      notified: true,
      priority: 0,
    },
  ];

  const totalEntries = waitlistEntries.length;
  const pendingNotifications = waitlistEntries.filter(
    (entry) => !entry.notified,
  ).length;
  const notifiedEntries = waitlistEntries.filter(
    (entry) => entry.notified,
  ).length;
  const highPriorityEntries = waitlistEntries.filter(
    (entry) => entry.priority > 0,
  ).length;

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Buscar cliente, servicio..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Add to Waitlist
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Contact className="h-4 w-4" />
                  New Customer
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UserCheck className="h-4 w-4" />
                  Existing Customer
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
            <CardTitle className="text-sm">Total Entries</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {totalEntries}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pending Notification</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {pendingNotifications}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Notified</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {notifiedEntries}
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">High Priority</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {highPriorityEntries}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {waitlistEntries.map((entry) => (
          <Card className="shadow-none" key={entry.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-base">
                    {entry.customerName}
                  </CardTitle>
                  <CardDescription>{entry.customerEmail}</CardDescription>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant="secondary">{entry.customerPhone}</Badge>
                  <Badge variant={entry.notified ? "default" : "secondary"}>
                    {entry.notified ? "Notified" : "Pending"}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Globe className="h-4 w-4" />
                  {entry.service}
                </Badge>
                {entry.preferredStaff && (
                  <Badge
                    variant="secondary"
                    className="flex items-center gap-1"
                  >
                    <User className="h-4 w-4" />
                    {entry.preferredStaff}
                  </Badge>
                )}
                {entry.priority > 0 && (
                  <Badge variant="destructive">High Priority</Badge>
                )}
              </div>

              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  {entry.preferredDate}
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  {entry.preferredTimeStart} - {entry.preferredTimeEnd}
                </div>
                {entry.notes && <p>{entry.notes}</p>}
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between border-t">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  <PhoneCall className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <MessageCircle className="h-4 w-4" />
                </Button>
                {!entry.notified && (
                  <Button variant="secondary" size="icon">
                    <Bell className="h-4 w-4" />
                  </Button>
                )}
                <Button variant="secondary" size="sm">
                  Create Appointment
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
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
