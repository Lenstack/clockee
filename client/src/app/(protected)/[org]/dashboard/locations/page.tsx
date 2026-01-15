import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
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
import { Globe, Map, MapPin, Plus, Search } from "lucide-react";

export default function LocationsPage() {
  return (
    <div className="p-4 space-y-8">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search location..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create location
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Map className="h-4 w-4" />
                  New
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {/* Location 1 */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Bogotá, Colombia</CardTitle>
            <CardDescription>Chapinero · GMT-5</CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <MapPin className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        {/* Location 2 */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Medellín, Colombia</CardTitle>
            <CardDescription>El Poblado · GMT-5</CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <MapPin className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        {/* Location 3 */}
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Remote</CardTitle>
            <CardDescription>Online services worldwide</CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Globe className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
