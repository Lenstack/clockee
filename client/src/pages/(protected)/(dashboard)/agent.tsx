import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bot,
  GraduationCap,
  Search,
  Shield,
  ShieldCheck,
  Wrench,
} from "lucide-react";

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
            <GraduationCap className="w-4 h-4" />
            Knowledge
          </TabsTrigger>
          <TabsTrigger value="tools">
            <Wrench className="w-4 h-4" />
            Tools
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck className="w-4 h-4" />
            Security
          </TabsTrigger>
        </TabsList>
        <TabsContent value="agent" className="flex flex-col gap-4 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <Card>
              <CardHeader>
                <CardTitle>Card Title</CardTitle>
                <CardDescription>Card Description</CardDescription>
              </CardHeader>
              <CardContent>
                <p>Card Content</p>
              </CardContent>
              <CardFooter>
                <p>Card Footer</p>
              </CardFooter>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Card Title</CardTitle>
                <CardDescription>Card Description</CardDescription>
              </CardHeader>
              <CardContent>
                <p>Card Content</p>
              </CardContent>
              <CardFooter>
                <p>Card Footer</p>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="knowledge" className="flex flex-col gap-4 pt-4">
          <div className="flex justify-between items-center gap-4">
            <InputGroup>
              <InputGroupInput placeholder="Search knowledge..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
          <div></div>
        </TabsContent>
        <TabsContent value="tools" className="flex flex-col gap-4 pt-4">
          <div className="flex justify-between items-center gap-4">
            <InputGroup>
              <InputGroupInput placeholder="Search tools..." />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
          <div></div>
        </TabsContent>
        <TabsContent value="security" className="flex flex-col gap-4 pt-4">
          <div></div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
