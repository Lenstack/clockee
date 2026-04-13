import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const HeroContainer = () => {
  return (
    <section className="px-8 py-16 lg:px-16 lg:py-24">
      <div className="flex flex-col items-center gap-12 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xl space-y-8">
          <Badge
            variant="outline"
            className="rounded-full border-primary/30 bg-primary/10 px-4 py-1.5 text-sm text-primary"
          >
            Announcing our SDK Flex
          </Badge>

          <h1 className="text-4xl font-medium tracking-tight text-foreground lg:text-5xl">
            <span className="text-balance">
              Empower your product with our versatile SDK
            </span>
          </h1>

          <p className="text-base leading-relaxed text-muted-foreground lg:text-lg">
            Seamlessly integrate advanced features into your app with our
            developer-friendly, scalable SDK. Save time, reduce complexity, and
            focus on building what matters
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="outline"
              className="rounded-full border-border bg-transparent text-foreground hover:bg-accent"
            >
              Get Started
              <ArrowRight className="ml-1 size-4" />
            </Button>
          </div>
        </div>

        <div className="relative w-full max-w-lg lg:max-w-xl">
          <img
            src="/3d-cubes.jpg"
            alt="3D metallic cubes"
            width={600}
            height={500}
            className="h-auto w-full object-contain"
          />
        </div>
      </div>
    </section>
  );
};
