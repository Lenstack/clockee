import { HeaderContainer } from "@/containers/home/header-container";
import { HeroContainer } from "@/containers/home/hero-container";
import { SocialProofContainer } from "@/containers/home/social-proof-container";
import { FeaturesContainer } from "@/containers/home/features-container";
import { HowItWorksContainer } from "@/containers/home/how-it-works-container";
import { AIShowcaseContainer } from "@/containers/home/ai-showcase-container";
import { MessagingContainer } from "@/containers/home/messaging-container";
import { PricingContainer } from "@/containers/home/pricing-container";
import { TestimonialsContainer } from "@/containers/home/testimonials-container";
import { FAQContainer } from "@/containers/home/faq-container";
import { CTAContainer } from "@/containers/home/cta-container";
import { FooterContainer } from "@/containers/home/footer-container";

export const HomePage = () => {
  return (
    <div className="min-h-screen bg-background">
      <HeaderContainer />
      <HeroContainer />
      <SocialProofContainer />
      <FeaturesContainer />
      <HowItWorksContainer />
      <AIShowcaseContainer />
      <MessagingContainer />
      <PricingContainer />
      <TestimonialsContainer />
      <FAQContainer />
      <CTAContainer />
      <FooterContainer />
    </div>
  );
};
