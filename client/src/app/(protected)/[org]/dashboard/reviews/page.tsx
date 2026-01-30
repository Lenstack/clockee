import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Link2,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Search,
  Star,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createServerApi } from "@/lib/wrapper";

export default async function ReviewsPage() {
  const api = await createServerApi("private");
  const reviewsRes = await api.reviews.GetReviews();

  const reviews = [
    {
      id: "rev-1",
      appointment_id: "app-1",
      customer_name: "John Doe",
      service_name: "Haircut",
      staff_name: "Jane Smith",

      rating: 5,
      title: "Excellent service",
      comment: "Very professional and friendly. Highly recommended.",

      is_active: true,
      is_public: true,
      responded: true,

      created_at: "2026-01-10T10:30:00Z",
    },
    {
      id: "rev-2",
      appointment_id: "app-2",
      customer_name: "Maria Lopez",
      service_name: "Massage Therapy",
      staff_name: "Carlos Ruiz",

      rating: 4,
      title: "Great experience",
      comment: "Relaxing session, will book again.",

      is_active: true,
      is_public: true,
      responded: false,

      created_at: "2026-01-11T14:00:00Z",
    },
    {
      id: "rev-3",
      appointment_id: "app-3",
      customer_name: "Alex Kim",
      service_name: "Consultation",
      staff_name: "Laura Chen",

      rating: 2,
      title: "Could be better",
      comment: "The appointment started late.",

      is_active: false,
      is_public: false,
      responded: false,

      created_at: "2026-01-12T09:15:00Z",
    },
  ];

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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="pl-2">
                <Plus className="w-4 h-4" />
                Create review
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="[--radius:1rem]">
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  <Link2 className="h-4 w-4" />
                  By Link
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <MessageCircle className="h-4 w-4" />
                  By Chat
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
              {reviews.filter((r) => r.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Public</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {reviews.filter((r) => r.is_public).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pending Replies</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {reviews.filter((r) => !r.responded).length}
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
                <CardDescription>{review.responded}</CardDescription>

                <div className="text-sm text-muted-foreground line-clamp-2">
                  {review.comment}
                </div>

                <div className="text-xs text-muted-foreground">
                  {review.customer_name} · {review.service_name}
                </div>

                <div className="text-xs text-muted-foreground">
                  Staff: {review.staff_name}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {review.is_public ? "Public" : "Private"}
                </Badge>

                {!review.responded && (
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
}
