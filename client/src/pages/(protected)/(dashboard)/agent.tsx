import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
        <TabsContent value="agent" className="flex flex-col gap-4">
          <div className="flex justify-end items-center gap-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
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
        <TabsContent value="knowledge" className="flex flex-col gap-4">
          <div className="flex justify-end items-center gap-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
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
        <TabsContent value="tools" className="flex flex-col gap-4">
          <div className="flex justify-end items-center gap-4">
            <Button variant="outline">
              <Shield className="w-4 h-4" />
              Save Changes
            </Button>
          </div>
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
      </Tabs>
    </div>
  );
};
