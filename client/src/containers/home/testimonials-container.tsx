import { Quote } from "lucide-react";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

const testimonials = [
  {
    quote:
      "Clockee eliminated our no-show problem. The AI agents handle rescheduling automatically, and our booking rate went up 40%.",
    name: "Sarah Chen",
    role: "Owner",
    company: "Bloom Spa",
  },
  {
    quote:
      "Finally, a scheduling tool that understands multi-location businesses. Our staff management is now centralized and simple.",
    name: "Marcus Rivera",
    role: "Operations Lead",
    company: "FitZone",
  },
  {
    quote:
      "The WhatsApp integration changed everything. Customers book directly from chat, and we reduced phone calls by 60%.",
    name: "Elena Kowalski",
    role: "Manager",
    company: "StyleStudio",
  },
];

export const TestimonialsContainer = () => {
  return (
    <section className="bg-muted/50 px-6 py-16 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center lg:mb-16">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground lg:text-4xl">
            Loved by businesses everywhere
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {testimonials.map((testimonial) => (
            <Card key={testimonial.name} className="py-6">
              <CardContent className="space-y-4">
                <Quote className="size-6 text-primary/40" />
                <p className="text-sm leading-relaxed text-foreground">
                  {testimonial.quote}
                </p>
              </CardContent>
              <CardFooter>
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {testimonial.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {testimonial.role} at {testimonial.company}
                  </div>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
