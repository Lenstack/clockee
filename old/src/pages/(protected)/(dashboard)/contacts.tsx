/**
 * Contacts Page - Placeholder
 * 
 * TODO: This page requires backend API endpoints that don't exist yet:
 * - GetCustomers
 * - CreateCustomer
 * - UpdateCustomer
 * - DeleteCustomer
 * 
 * Uncomment the full implementation once the backend API is ready.
 */

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Users, Plus } from "lucide-react";

export const ContactsPage = () => {
  return (
    <div className="p-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Contacts
              </CardTitle>
              <CardDescription>
                Manage your customer contacts and relationships
              </CardDescription>
            </div>
            <Button disabled>
              <Plus className="w-4 h-4 mr-2" />
              Add Contact
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Users className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold mb-2">Contacts Coming Soon</h3>
            <p className="max-w-md mx-auto">
              The contacts feature requires backend API endpoints that are currently under development.
              Please check back later or contact support for updates.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
