import { AppLogo } from "@/components/app-logo";
import { Link } from "react-router";

export const AppFooter = ({
  navItems,
}: {
  navItems: { group: string; items: { href: string; title: string }[] }[];
}) => {
  return (
    <footer className="p-8 pt-20 bg-background/50 backdrop-blur-3xl dark:bg-transparent">
      <div className="grid gap-12 md:grid-cols-5 mx-auto max-w-7xl">
        <div className="md:col-span-2">
          <Link to="/" aria-label="go home" className="block size-fit">
            <AppLogo
              src="https://html.tailus.io/blocks/customers/column.svg"
              alt="column"
            />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 md:col-span-3">
          {navItems.map((link, index) => (
            <div key={index} className="space-y-4 text-sm">
              <span className="block font-medium">{link.group}</span>
              {link.items.map((item, index) => (
                <Link
                  key={index}
                  to={item.href}
                  className="text-muted-foreground hover:text-primary block duration-150"
                >
                  <span>{item.title}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-12 flex flex-wrap items-end justify-between gap-6 p-8 border-t">
        <span className="text-muted-foreground order-last block text-center text-sm md:order-first">
          © {new Date().getFullYear()} Tailark, All rights reserved
        </span>
        <div className="order-first flex flex-wrap justify-center gap-6 text-sm md:order-last">
          <span className="text-muted-foreground order-last block text-center text-sm md:order-first">
            System Status
          </span>
        </div>
      </div>
    </footer>
  );
};
