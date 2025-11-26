import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const HomeHero = () => {
  return (
    <section className="py-32">
      <Badge variant="default">READY TO GROW? WE'RE READY TO GO</Badge>
      <h1>CUSTOMIZE YOUR AI AGENT'S AND MAXIMIZE YOUR PRODUCTIVITY</h1>
      <p>
        Accelerate your growth with Clockee's AI agent. Our AI agent is designed
        to help you manage your time efficiently and maximize your productivity.
        Explore our features and start managing your time efficiently.
      </p>
      <Button>GROWING WITH US</Button>
      <Button>SCHEDULE DEMO</Button>
    </section>
  );
};
