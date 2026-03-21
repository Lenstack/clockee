import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const SubscribeCancelPage = () => {
  return (
    <div className="flex justify-center items-center">
      <Card>
        <CardHeader>
          <CardTitle>Subscription Cancelled</CardTitle>
          <CardDescription>
            Your subscription has been cancelled. Thank you for using us.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button>Back to subscribe</Button>
        </CardFooter>
      </Card>
    </div>
  );
};
