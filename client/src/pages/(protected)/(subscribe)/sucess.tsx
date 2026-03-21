import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const SubscribeSuccessPage = () => {
  return (
    <div className="flex justify-center items-center">
      <Card>
        <CardHeader>
          <CardTitle>Subscription Successful</CardTitle>
          <CardDescription>
            Thank you for subscribing. Your payment has been processed
            successfully.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button>Go to Dashboard</Button>
        </CardFooter>
      </Card>
    </div>
  );
};
