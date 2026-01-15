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
} from "lucide-react";

export default function StaffPage() {
  const staffMembers = [
    {
      id: 1,
      name: "John Doe",
      roles: ["Manager", "Supervisor"],
      phone: "+57 321 010 1001",
      email: "john@salon.com",
      type: "Full-time",
      is_active: true,
      services: ["Masaje relajante", "Masaje terapéutico"],
      notes: "Disponible lunes y miércoles",
    },
    {
      id: 2,
      name: "Jane Smith",
      roles: ["Developer"],
      phone: "+57 321 010 1002",
      email: "jane@salon.com",
      type: "Part-time",
      is_active: true,
      services: ["Masaje relajante", "Masaje terapéutico"],
      notes: "Disponible martes y jueves",
    },
    {
      id: 3,
      name: "Alice Johnson",
      roles: ["Designer"],
      phone: "+57 321 010 1003",
      email: "alice@salon.com",
      type: "Full-time",
      is_active: true,
      services: ["Masaje relajante", "Masaje terapéutico"],
      notes: "Disponible lunes y miércoles",
    },
    {
      id: 4,
      name: "Bob Brown",
      roles: ["Developer"],
      phone: "+57 321 010 1004",
      email: "bob@salon.com",
      type: "Part-time",
      is_active: true,
      services: ["Masaje relajante", "Masaje terapéutico"],
      notes: "Disponible martes y jueves",
    },
    {
      id: 5,
      name: "Laura Gómez",
      roles: ["Massage Therapist"],
      phone: "+57 321 010 1006",
      email: "laura@salon.com",
      type: "Temporary",
      is_active: true,
      services: ["Masaje relajante", "Masaje terapéutico"],
      notes: "Disponible martes y jueves",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search staff member..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Add Staff
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Contact className="h-4 w-4" />
                  Temporal
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <UserCheck className="h-4 w-4" />
                  Member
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
            <CardTitle className="text-sm">Total Staff Members</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active Staff Members</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Inactive Staff Members</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Staff Tags</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {staffMembers.map((staffMember, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <CardTitle className="text-base">
                    {staffMember.name}
                  </CardTitle>
                  <CardDescription>{staffMember.email}</CardDescription>
                </div>
                <div className="space-x-2">
                  <Badge variant="secondary">{staffMember.phone}</Badge>
                  <Badge variant="secondary">{staffMember.type}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-1">
                {staffMember.roles &&
                  staffMember.roles.map((role, index) => (
                    <Badge
                      variant="secondary"
                      className="flex items-center gap-1"
                      key={index}
                    >
                      <Globe className="h-4 w-4" />
                      {role}
                    </Badge>
                  ))}
              </div>
            </CardContent>
            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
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
