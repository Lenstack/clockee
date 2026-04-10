export const AppLogo = ({ src, alt }: { src: string; alt: string }) => {
  return (
    <img
      src={src}
      alt={alt}
      className="h-10 w-fit dark:invert"
      width={100}
      height={100}
    />
  );
};
