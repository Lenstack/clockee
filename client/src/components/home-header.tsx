import { AppLogo } from "@/components/app-logo";
import Link from "next/link";
import { Button } from "./ui/button";

export const HomeHeader = ({
  navItems,
}: {
  navItems: { href: string; label: string }[];
}) => {
  return (
    <header className="border-b flex items-center justify-between gap-4">
      <section className="flex items-center justify-between gap-8">
        <AppLogo
          src="https://html.tailus.io/blocks/customers/column.svg"
          alt="column"
        />
        <nav className="space-x-6">
          {navItems.map((item, index) => (
            <Link key={index} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
      </section>
      <section className="flex items-center justify-between">
        <Button variant="default">Get Started</Button>
      </section>
    </header>
  );
};
