/**
 * Logo Cloud Container
 *
 * Phase 3/8: Logo cloud for social proof on landing page
 * Placeholder implementation
 */

/**
 * Logo cloud component showing trusted companies
 *
 * @returns Logo cloud JSX
 */
export function LogoCloud() {
  return (
    <section className="py-12 border-y">
      <div className="container mx-auto px-4">
        <p className="text-center text-sm text-muted-foreground mb-8">
          Trusted by businesses worldwide
        </p>
        <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16">
          {[
            "Company A",
            "Company B",
            "Company C",
            "Company D",
            "Company E",
          ].map((company) => (
            <div
              key={company}
              className="text-2xl font-bold text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              {company}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
