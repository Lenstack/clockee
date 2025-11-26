import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";

export default function HomePage() {
  return (
    <div>
      <header>
        <Image src="#" alt="Clockee Logo" width={100} height={100} />
        <nav>
          <Link href="#">Use cases</Link>
          <Link href="#">Solution</Link>
          <Link href="#">Features</Link>
          <Link href="#">Pricing</Link>
        </nav>
        <section>
          <Button>Connect</Button>
          <Button>Get Started</Button>
        </section>
      </header>
      <main>
        <section>
          <Badge variant="default">READY TO GROW? WE'RE READY TO GO</Badge>
          <h1>CUSTOMIZE YOUR AI AGENT'S AND MAXIMIZE YOUR PRODUCTIVITY</h1>
          <p>
            Accelerate your growth with Clockee's AI agent. Our AI agent is
            designed to help you manage your time efficiently and maximize your
            productivity. Explore our features and start managing your time
            efficiently.
          </p>
          <Button>GROWING WITH US</Button>
          <Button>SCHEDULE DEMO</Button>
        </section>
        <section></section>
        <section></section>
        <section></section>
      </main>
      <footer>
        <nav>
          <a href="#">Terms of Service</a>
          <a href="#">Privacy Policy</a>
          <a href="#">Prohibited Policies</a>
          <a href="#">Become a Partner</a>
          <a href="#">Contact Us</a>
          <a href="#">FAQ</a>
        </nav>
        <p>&copy; {new Date().getFullYear()} CLOCKEE. LTD.</p>
      </footer>
    </div>
  );
}
