/**
 * Solution Container
 *
 * Phase 3: Migrated from old/src/containers/home/solution.tsx
 * Landing page solution section
 *
 * TODO: Update with real use cases
 */

/**
 * Solution container component
 *
 * Displays how the platform solves customer problems
 */
export const SolutionContainer = () => {
  return (
    <section className="bg-primary text-primary-foreground py-16 md:py-32">
      <div className="mx-auto max-w-5xl px-6 text-center">
        <h2 className="text-4xl font-semibold lg:text-5xl">
          The Solution Your Business Needs
        </h2>
        <p className="mt-6 text-lg text-primary-foreground/80">
          Stop spending hours on manual scheduling. Let AI handle it while you
          focus on growing your business.
        </p>
        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="text-center">
            <div className="text-4xl font-bold">10x</div>
            <p className="mt-2 text-primary-foreground/80">
              Faster response time
            </p>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold">24/7</div>
            <p className="mt-2 text-primary-foreground/80">Always available</p>
          </div>
          <div className="text-center">
            <div className="text-4xl font-bold">90%</div>
            <p className="mt-2 text-primary-foreground/80">
              Customer satisfaction
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
