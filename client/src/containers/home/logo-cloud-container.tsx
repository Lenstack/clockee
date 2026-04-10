/**
 * Logo Cloud Container
 * 
 * Phase 3: Migrated from old/src/containers/home/logo-cloud.tsx
 * Landing page social proof section
 * 
 * TODO: Update with real partner logos
 */

/**
 * Fake company logos for placeholder
 */
const LOGOS = [
  { name: 'Company 1', color: 'text-blue-500' },
  { name: 'Company 2', color: 'text-red-500' },
  { name: 'Company 3', color: 'text-green-500' },
  { name: 'Company 4', color: 'text-purple-500' },
  { name: 'Company 5', color: 'text-orange-500' },
  { name: 'Company 6', color: 'text-pink-500' },
];

/**
 * Logo cloud container component
 * 
 * Displays trusted company logos
 */
export const LogoCloudContainer = () => {
  return (
    <section className="py-16 bg-muted/30">
      <div className="mx-auto max-w-5xl px-6">
        <p className="text-center text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Trusted by innovative companies
        </p>
        <div className="mt-8 grid grid-cols-2 gap-8 md:grid-cols-3 lg:grid-cols-6">
          {LOGOS.map((logo, index) => (
            <div
              key={index}
              className="flex items-center justify-center"
            >
              <div className={`h-12 w-32 rounded-md bg-background shadow-sm flex items-center justify-center ${logo.color} font-semibold`}>
                {logo.name}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
