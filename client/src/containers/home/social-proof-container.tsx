import { Separator } from "@/components/ui/separator";

export const SocialProofContainer = () => {
  const brands = [
    { name: "Bloom Spa", weight: "font-semibold" },
    { name: "FitZone", weight: "font-bold" },
    { name: "StyleStudio", weight: "font-medium" },
    { name: "WellnessHub", weight: "font-semibold" },
    { name: "PeakHealth", weight: "font-bold italic" },
    { name: "CleanCut", weight: "font-semibold uppercase tracking-wide" },
  ];

  return (
    <section className="px-6 lg:px-8">
      <Separator className="mx-auto max-w-7xl" />
      <div className="mx-auto max-w-7xl py-12 text-center">
        <p className="mb-8 text-sm text-muted-foreground">
          Trusted by 2,000+ businesses worldwide
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 lg:gap-x-16">
          {brands.map((brand) => (
            <span
              key={brand.name}
              className={`text-lg text-muted-foreground/60 ${brand.weight} transition-colors hover:text-muted-foreground`}
            >
              {brand.name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};
