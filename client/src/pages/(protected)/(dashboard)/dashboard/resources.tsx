/**
 * Resources Page
 *
 * Phase 3: Resources management
 * TODO: Replace with real resources data
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Plus, Folder } from "lucide-react";

export const ResourcesPage = () => {
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Resources</h1>
          <p className="text-sm text-muted-foreground">
            Manage documents and resources
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Upload Resource
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {["Documents", "Images", "Templates"].map((folder, i) => (
          <Card key={i} className="cursor-pointer hover:bg-accent">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <Folder className="h-8 w-8 text-primary" />
                <div>
                  <h3 className="font-semibold">{folder}</h3>
                  <p className="text-sm text-muted-foreground">12 items</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Files</CardTitle>
          <CardDescription>Recently uploaded resources</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              "Employee Handbook.pdf",
              "Booking Policy.docx",
              "FAQ Template.txt",
            ].map((file, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 rounded-lg border"
              >
                <FileText className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm">{file}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResourcesPage;
