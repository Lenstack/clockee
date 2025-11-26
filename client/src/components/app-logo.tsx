import Image from "next/image";

export const AppLogo = ({ src, alt }: { src: string; alt: string }) => {
  return (
    <div className="flex items-center justify-center">
      <Image
        src={src}
        alt={alt}
        className="h-5 w-fit dark:invert"
        width={100}
        height={100}
      />
    </div>
  );
};
