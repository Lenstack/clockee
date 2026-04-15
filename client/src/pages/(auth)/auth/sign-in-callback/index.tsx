import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";

export const SignInCallbackPage = () => {
  return (
    <Empty className="h-screen flex justify-center items-center">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Signing In...</EmptyTitle>
        <EmptyDescription>Please wait a moment.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
};
