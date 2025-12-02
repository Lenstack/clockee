"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { useAuthClient } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { PUBLIC_ROUTES } from "@/constants/routes";

export const AppHeader = ({
  navItems,
}: {
  navItems: { href: string; label: string }[];
}) => {
  const authClient = useAuthClient();
  const router = useRouter();

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
      router.push(PUBLIC_ROUTES.SIGN_IN);
    } catch (error) {
      console.error("Sign out failed:", error);
      // You could show a toast here
      alert("Failed to sign out. Please try again.");
    }
  };
  return (
    <header>
      <nav className="bg-background/50 fixed z-20 w-full border-b backdrop-blur-3xl">
        <div className="mx-auto max-w-5xl px-6 py-4 transition-all duration-300">
          <div className="relative flex flex-wrap items-center justify-between gap-6 py-3 lg:gap-0 lg:py-4">
            <div className="flex w-full items-center justify-between gap-12 lg:w-auto">
              <Link
                href="/"
                aria-label="home"
                className="flex items-center space-x-2"
              >
                <AppLogo
                  src="https://html.tailus.io/blocks/customers/column.svg"
                  alt="column"
                />
              </Link>

              <button className="relative z-20 -m-2.5 -mr-4 block cursor-pointer p-2.5 lg:hidden">
                <Menu className="in-data-[state=active]:rotate-180 in-data-[state=active]:scale-0 in-data-[state=active]:opacity-0 m-auto size-4 duration-200" />
                <X className="in-data-[state=active]:rotate-0 in-data-[state=active]:scale-100 in-data-[state=active]:opacity-100 absolute inset-0 m-auto size-4 -rotate-180 scale-0 opacity-0 duration-200" />
              </button>

              <div className="hidden lg:block">
                <ul className="flex gap-6 text-sm">
                  {navItems &&
                    navItems.map((item, index) => (
                      <li key={index}>
                        <Link
                          href={item.href}
                          className="hover:underline block duration-150"
                        >
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            </div>

            <div className="bg-background in-data-[state=active]:block lg:in-data-[state=active]:flex mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-zinc-300/20 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none dark:lg:bg-transparent">
              <div className="lg:hidden">
                <ul className="space-y-6 text-base">
                  {navItems &&
                    navItems.map((item, index) => (
                      <li key={index}>
                        <Link
                          href={item.href}
                          className="hover:underline block duration-150"
                        >
                          <span>{item.label}</span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
              <div className="flex w-full flex-col space-y-3 sm:flex-row sm:gap-3 sm:space-y-0 md:w-fit">
                <Button onClick={handleSignOut}>Sign Out</Button>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
};
