/**
 * Home Solution Container
 *
 * Phase 3/8: Solution section for landing page
 * Placeholder implementation
 */

/**
 * Home solution section component
 *
 * @returns Solution section JSX
 */
export function HomeSolution() {
  return (
    <section className="py-20 bg-muted/50">
      <div className="container mx-auto px-4">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold mb-6">
              How It Works
            </h2>
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold mb-2">
                  1. Connect Your Accounts
                </h3>
                <p className="text-muted-foreground">
                  Link your social media and calendar accounts in minutes.
                </p>
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">
                  2. Configure AI Agents
                </h3>
                <p className="text-muted-foreground">
                  Set up your AI agents to handle bookings automatically.
                </p>
              </div>
              <div>
                <h3 className="text-xl font-semibold mb-2">3. Watch It Grow</h3>
                <p className="text-muted-foreground">
                  Let our AI handle the busy work while you focus on your
                  business.
                </p>
              </div>
            </div>
          </div>
          <div className="bg-card rounded-lg p-8 shadow-lg">
            <div className="aspect-square bg-linear-to-br from-primary/20 to-secondary/20 rounded-lg flex items-center justify-center">
              <span className="text-muted-foreground">Dashboard Preview</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
