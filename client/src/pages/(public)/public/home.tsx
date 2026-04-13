import { HeaderContainer } from "@/containers/home/header-container";
import { HeroContainer } from "@/containers/home/hero-container";
import { LogoCloudContainer } from "@/containers/home/logo-cloud-container";

export const HomePage = () => {
  return (
    <div className="min-h-screen bg-background">
      <HeaderContainer />
      <HeroContainer />
      <LogoCloudContainer />
    </div>
  );
};
