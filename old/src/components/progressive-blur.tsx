import clsx from "clsx";

interface ProgressiveBlurProps {
  className?: string;
  direction?: "left" | "right";
  blurIntensity?: number;
}

export const ProgressiveBlur = ({
  className,
  direction = "left",
  blurIntensity = 2,
}: ProgressiveBlurProps) => {
  // Definir dirección del degradado
  const gradient =
    direction === "left"
      ? "bg-gradient-to-r from-background/80 to-transparent"
      : "bg-gradient-to-l from-background/80 to-transparent";

  return (
    <div
      className={clsx(
        "pointer-events-none absolute top-0 h-full",
        gradient,
        className,
      )}
      style={{
        backdropFilter: `blur(${blurIntensity * 4}px)`,
        WebkitBackdropFilter: `blur(${blurIntensity * 4}px)`,
      }}
    />
  );
};
