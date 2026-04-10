/**
 * Hero Container
 * 
 * Phase 3: Migrated from old/src/containers/home/hero.tsx
 * Landing page hero section with CTAs
 * 
 * TODO: Update with real routing and tracking
 */

import { Button } from '@/components/ui/button';
import { Link } from 'react-router';

/**
 * Hero container component
 * 
 * Displays the main landing page hero section
 */
export const HeroContainer = () => {
  return (
    <section>
      <div className="relative mx-auto flex max-w-7xl flex-col px-6 lg:block">
        <div className="mx-auto max-w-lg text-center lg:ml-0 lg:w-1/2 lg:text-left">
          <h1 className="mt-8 max-w-2xl text-balance text-5xl font-medium md:text-6xl lg:mt-16 xl:text-7xl">
            AI-Powered Appointment Scheduling for Social Media
          </h1>
          <p className="mt-8 max-w-2xl text-pretty text-lg">
            Let your AI agents manage your appointments through social media, so
            you can focus on your business. Effortlessly schedule, reschedule,
            and get reminders.
          </p>

          <div className="mt-12 flex flex-col items-center justify-center gap-2 sm:flex-row lg:justify-start">
            <Button asChild size="lg" className="px-5 text-base">
              <Link to="/auth/sign-in">
                <span className="text-nowrap">Watch Now</span>
              </Link>
            </Button>
            <Button
              key={2}
              asChild
              size="lg"
              variant="ghost"
              className="px-5 text-base"
            >
              <Link to="/auth/sign-up">
                <span className="text-nowrap">Book an Appointment</span>
              </Link>
            </Button>
          </div>
        </div>
        {/* TODO: Replace with proper image component */}
        <img
          className="-z-10 order-first ml-auto h-56 w-full object-cover invert sm:h-96 lg:absolute lg:inset-0 lg:-right-20 lg:-top-96 lg:order-last lg:h-max lg:w-2/3 lg:object-contain dark:mix-blend-lighten dark:invert-0"
          src="https://ik.imagekit.io/lrigu76hy/tailark/abstract-bg.jpg?updatedAt=1745733473768"
          alt="Abstract background"
          height="4000"
          width="3000"
        />
      </div>
    </section>
  );
};
