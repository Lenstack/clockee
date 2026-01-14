import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
  CardContent,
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
import {
  Star,
  MessageCircle,
  MoreHorizontal,
  Trash,
  Plus,
  Search,
  Edit,
} from "lucide-react";

export default function ReviewsPage() {
  const reviews = [
    {
      id: 1,
      reviewer: "Camila Torres",
      product: "Auriculares X200",
      rating: 5,
      date: "2026-01-08",
      text: "Excelente calidad de sonido y comodidad. Recomendados.",
      status: "published",
      helpful: 12,
    },
    {
      id: 2,
      reviewer: "Diego Ramírez",
      product: "Smartwatch S3",
      rating: 4,
      date: "2026-01-10",
      text: "Muy bueno en general, la batería podría mejorar.",
      status: "published",
      helpful: 4,
    },
    {
      id: 3,
      reviewer: "Laura Gómez",
      product: "Bolsa Urbana",
      rating: 3,
      date: "2026-01-05",
      text: "Buena estética pero el cierre se siente débil.",
      status: "pending",
      helpful: 2,
    },
    {
      id: 4,
      reviewer: "Sergio Muñoz",
      product: "Cámara Pocket",
      rating: 5,
      date: "2026-01-02",
      text: "Compacta y con muy buena calidad de imagen para su tamaño.",
      status: "published",
      helpful: 21,
    },
    {
      id: 5,
      reviewer: "Isabela Cruz",
      product: "Cafetera Barista",
      rating: 2,
      date: "2025-12-28",
      text: "Difícil de limpiar y ruidosa.",
      status: "archived",
      helpful: 0,
    },
  ];

  const total = reviews.length;
  const published = reviews.filter((r) => r.status === "published").length;
  const pending = reviews.filter((r) => r.status === "pending").length;
  const avgRating = (
    reviews.reduce((acc, r) => acc + r.rating, 0) / Math.max(1, reviews.length)
  ).toFixed(1);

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
                  <Star className="h-4 w-4" />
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
            <CardTitle className="text-sm">Total de reseñas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {total}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Publicadas</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {published}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Pendientes</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {pending}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Rating medio</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              {avgRating}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {reviews.map((review) => (
          <Card className="shadow-none" key={review.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span className="font-semibold">{review.reviewer}</span>
                    <span className="text-sm text-muted-foreground">
                      • {review.product}
                    </span>
                  </CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    {review.date}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1">
                  <Badge
                    variant="secondary"
                    className="flex items-center gap-1"
                  >
                    <Star className="h-4 w-4" />
                    {review.rating}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <p className="text-sm mb-2">{review.text}</p>
              <div className="flex items-center gap-2">
                <Badge>{review.status}</Badge>
                <Badge variant="outline">{review.helpful} helpful</Badge>
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  <MessageCircle className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <Edit className="h-4 w-4" />
                </Button>
                <Button variant="secondary" size="icon">
                  <Star className="h-4 w-4" />
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="flex items-center gap-2">
                    <Edit className="h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    className="flex items-center gap-2"
                  >
                    <Trash className="h-4 w-4" />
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
