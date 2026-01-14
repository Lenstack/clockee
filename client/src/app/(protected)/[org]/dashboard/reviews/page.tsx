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
  Bot,
  Copy,
  Globe,
  Link2,
  MessageCircle,
  MessageCircleMore,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Star,
  Trash,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Switch } from "@radix-ui/react-switch";
import { Badge } from "@/components/ui/badge";

export default function ReviewsPage() {
  const reviews = [
    {
      id: 1,
      customer: "Juan Pérez",
      rating: 5,
      title: "Excelente servicio",
      comment:
        "Muy puntual y profesional. El mejor corte que he tenido en años.",
      date: "12 ene. 2026",
      verified: true,
      is_public: true,
      response:
        "¡Gracias Juan! Nos encanta saber que quedaste tan satisfecho. ¡Te esperamos pronto!",
    },
    {
      id: 2,
      customer: "Ana López",
      rating: 4,
      title: "Buena experiencia",
      comment: "Todo bien organizado, solo un pequeño retraso de 5 minutos.",
      date: "10 ene. 2026",
      verified: true,
      is_public: true,
      response: null,
    },
    {
      id: 3,
      customer: "Pedro García",
      rating: 5,
      title: "",
      comment: "Increíble atención y resultados perfectos. 100% recomendado.",
      date: "9 ene. 2026",
      verified: false,
      is_public: true,
      response: "¡Gracias Pedro por tus palabras! Es un placer atenderte.",
    },
    {
      id: 4,
      customer: "María Rodríguez",
      rating: 3,
      title: "Puede mejorar",
      comment:
        "El personal fue amable, pero el resultado no fue lo que esperaba.",
      date: "7 ene. 2026",
      verified: true,
      is_public: false,
      response:
        "Hola María, lamentamos que no haya sido la experiencia esperada. Nos gustaría contactarte para entender mejor y mejorar.",
    },
    {
      id: 5,
      customer: "Luis Hernández",
      rating: 5,
      title: "Perfecto como siempre",
      comment: "Llevo años viniendo y nunca decepcionan.",
      date: "5 ene. 2026",
      verified: true,
      is_public: true,
      response: null,
    },
    {
      id: 6,
      customer: "Sofía Martínez",
      rating: 5,
      title: "Recomendado",
      comment: "Ambiente agradable y excelente atención.",
      date: "4 ene. 2026",
      verified: true,
      is_public: true,
      response: "¡Gracias Sofía! Nos alegra mucho tu comentario.",
    },
    {
      id: 7,
      customer: "Carlos Ramírez",
      rating: 4,
      title: "Muy bueno",
      comment: "Buen servicio, aunque el precio es un poco alto.",
      date: "2 ene. 2026",
      verified: false,
      is_public: true,
      response: null,
    },
    {
      id: 8,
      customer: "Laura Gómez",
      rating: 5,
      title: "¡Increíble!",
      comment: "El estilista entendió exactamente lo que quería.",
      date: "1 ene. 2026",
      verified: true,
      is_public: true,
      response: "¡Gracias Laura! Ese es nuestro objetivo siempre.",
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
            <CardDescription className="text-2xl font-semibold text-foreground">
              5
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Ranting Average</CardTitle>
            <div className="flex flex-col md:flex-row justify-between gap-2">
              <CardDescription className="text-2xl font-semibold text-foreground">
                4 / 5
              </CardDescription>
              <RatingStars rating={4} size="default" />
            </div>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Review Verified</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              0
            </CardDescription>
          </CardHeader>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Review Responded</CardTitle>
            <CardDescription className="text-2xl font-semibold text-foreground">
              4
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {reviews.map((review, key) => (
          <Card className="shadow-none" key={key}>
            <CardHeader>
              <div className="flex justify-between items-start gap-2">
                <div className="space-y-4">
                  <CardTitle className="text-base">{review.customer}</CardTitle>
                  <CardDescription>{review.date}</CardDescription>
                </div>
                <RatingStars rating={review.rating} />
              </div>
            </CardHeader>

            <CardContent className="h-32 flex flex-col justify-between gap-4">
              <CardDescription className="text-sm leading-relaxed line-clamp-2">
                {review.comment}
              </CardDescription>

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Globe className="h-4 w-4" />
                  Responded
                </Badge>
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between gap-4 border-t text-muted-foreground">
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="icon">
                  <Settings className="h-4 w-4" />
                </Button>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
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

const RatingStars = ({
  rating,
  size = "small",
}: {
  rating: number;
  size?: "default" | "small";
}) => {
  const starSize = size === "small" ? "w-4 h-4" : "w-5 h-5";
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${starSize} ${
            star <= rating ? "text-yellow-400 fill-yellow-400" : "text-gray-300"
          }`}
        />
      ))}
    </div>
  );
};
