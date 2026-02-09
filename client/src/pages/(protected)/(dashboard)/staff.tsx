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
import { StaffDropdown } from "@/containers/staff/staff-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const StaffPage = () => {
  const [staffs, setStaffs] = useState<entities.Staff[]>([]);

  const getStaffs = async () => {
    try {
      const api = await createServerApi("private");
      const { staffs } = await api.scheduling.GetStaffs({
        organization_id: "org-1",
      });
      setStaffs(staffs);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    getStaffs();
  }, []);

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
          <StaffDropdown />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Staff</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staffs.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {staffs.filter((s) => s.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Providers</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Admins</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {staffs.map((staff, key) => (
          <Card key={key} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{staff.user_id}</CardTitle>
                <CardDescription>
                  {staff.email ?? "No email provided"}
                </CardDescription>

                <div className="text-xs text-muted-foreground">
                  {staff.phone ?? "unspecified"}
                </div>

                <div className="text-xs text-muted-foreground">
                  {staff.booking_priority}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <Badge variant="secondary" className="capitalize">
                {staff.is_active ? "Active" : "Inactive"}
              </Badge>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View profile</DropdownMenuItem>
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Availability</DropdownMenuItem>
                  <DropdownMenuItem>Assigned services</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Deactivate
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
