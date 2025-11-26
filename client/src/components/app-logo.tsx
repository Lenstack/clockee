import Image from "next/image";

export const AppLogo = ({ src, alt }: { src: string; alt: string }) => {
  return (
    <div className="flex items-center justify-center">
      <Image src={src} alt={alt} className="h-10 w-10" />
    </div>
  );
};
