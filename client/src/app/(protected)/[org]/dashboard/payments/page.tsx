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
import { Banknote, CreditCard, Landmark, Plus, Search } from "lucide-react";

export default function PaymentsPage() {
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search payment..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create payment
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <CreditCard className="h-4 w-4" />
                  Credit Card
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Banknote className="h-4 w-4" />
                  Cash
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Landmark className="h-4 w-4" />
                  Payment Link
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
            <CardTitle className="text-sm">Total Payments</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Cash</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Card Debit / Credit</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Link</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Credit Card Payment</CardTitle>
            <CardDescription>
              A payment method that allows users to pay for services using a
              credit card
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <CreditCard className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Cash Payment</CardTitle>
            <CardDescription>
              A payment method that allows users to pay for services using cash
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Banknote className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Payment Link</CardTitle>
            <CardDescription>
              A link that can be shared to pay for a service
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-end text-muted-foreground">
            <Button variant="secondary" size="icon">
              <Landmark className="h-4 w-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
