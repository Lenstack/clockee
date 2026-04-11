/**
 * Staff Page
 *
 * Phase 3: Staff management
 * TODO: Replace with real staff data
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { User, Plus, Mail, Phone } from "lucide-react";

export const StaffPage = () => {
  const mockStaff = [
    {
      id: 1,
      name: "Alice Johnson",
      role: "Manager",
      email: "alice@example.com",
      status: "active",
    },
    {
      id: 2,
      name: "Bob Smith",
      role: "Agent",
      email: "bob@example.com",
      status: "active",
    },
    {
      id: 3,
      name: "Carol White",
      role: "Agent",
      email: "carol@example.com",
      status: "inactive",
    },
  ];

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Staff</h1>
          <p className="text-sm text-muted-foreground">
            Manage your team members
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Staff
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {mockStaff.map((staff) => (
          <Card key={staff.id}>
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">{staff.name}</h3>
                  <p className="text-sm text-muted-foreground">{staff.role}</p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {staff.email}
                    </span>
                  </div>
                </div>
                <Badge
                  variant={staff.status === "active" ? "default" : "secondary"}
                >
                  {staff.status === "active" ? "Active" : "Inactive"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default StaffPage;
