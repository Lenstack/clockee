import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bot, Library, Shield, Wrench } from "lucide-react";

export const AgentDetailsPage = () => {
  return (
    <div className="space-y-4">
      <Tabs defaultValue="agent" className="p-4">
        <TabsList>
          <TabsTrigger value="agent">
            <Bot className="w-4 h-4" />
            Agent
          </TabsTrigger>
          <TabsTrigger value="knowledge">
            <Library className="w-4 h-4" />
            Knowledge
          </TabsTrigger>
          <TabsTrigger value="tools">
            <Wrench className="w-4 h-4" />
            Tools
          </TabsTrigger>
        </TabsList>
        <TabsContent value="agent">
          <div className="flex justify-end items-center gap-4 border-b p-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
          <div className="p-4">Content</div>
        </TabsContent>
        <TabsContent value="knowledge">
          <div className="flex justify-end items-center gap-4 border-b p-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
          <div className="p-4">Content</div>
        </TabsContent>
        <TabsContent value="tools">
          <div className="flex justify-end items-center gap-4 border-b p-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
          <div className="p-4">Content</div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
