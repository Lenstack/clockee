import { Badge } from "@/components/ui/badge";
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
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ReviewDropdown } from "@/containers/reviews/review-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search, Star } from "lucide-react";
import { useEffect, useState } from "react";

export const ReviewsPage = () => {
  const [reviews, setReviews] = useState<entities.Review[]>([]);

  const GetReviews = async () => {
    try {
      const api = await createServerApi("private");
      const { reviews } = await api.reviews.GetReviews({});
      setReviews(reviews);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    GetReviews();
  }, []);

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search review..." />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <ButtonGroup>
          <ReviewDropdown />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Reviews</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {reviews.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Public</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pending Replies</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {reviews.map((review) => (
          <Card key={review.id} className={"shadow-none"}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="space-y-4">
                <CardTitle className="text-base flex items-center gap-1">
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </CardTitle>

                <CardTitle className="text-base">{review.title}</CardTitle>
                <CardDescription>{review.customer_id}</CardDescription>

                <div className="text-sm text-muted-foreground line-clamp-2">
                  {review.comment}
                </div>

                <div className="text-xs text-muted-foreground">
                  {review.service_id}
                </div>

                <div className="text-xs text-muted-foreground">
                  {review.staff_id}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {review.is_public ? "Public" : "Private"}
                </Badge>

                {!review.responded_at && (
                  <Badge variant="outline">Pending reply</Badge>
                )}
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>View</DropdownMenuItem>
                  <DropdownMenuItem>Reply</DropdownMenuItem>
                  <DropdownMenuItem>
                    {review.is_public ? "Make private" : "Make public"}
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
