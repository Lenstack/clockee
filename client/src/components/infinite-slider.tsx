"use client";
import { motion, useAnimation } from "framer-motion";
import { useRef, useEffect, useState, type ReactNode } from "react";

interface InfiniteSliderProps {
  children: ReactNode;
  speed?: number;
  speedOnHover?: number;
  gap?: number;
  className?: string;
}

export const InfiniteSlider = ({
  children,
  speed = 40,
  speedOnHover = 20,
  gap = 64,
  className = "",
}: InfiniteSliderProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const controls = useAnimation();
  const [isHovered, setIsHovered] = useState(false);

  // Calculate total width of children
  useEffect(() => {
    if (containerRef.current) {
      // The width is divided by 2 because we are duplicating the children
      setWidth(containerRef.current.scrollWidth / 2);
    }
  }, [children]);

  // Animate with the desired speed
  const startAnimation = (velocity: number) => {
    if (!width) return;

    controls.stop(); // Stop any existing animation

    // Get current X position
    const currentX = parseFloat(
      getComputedStyle(containerRef.current!).transform.split(",")[4] || "0",
    );

    // Calculate remaining distance and duration
    const remainingDistance = Math.abs(width + currentX);
    const remainingDuration = remainingDistance / velocity;

    // Start animation with calculated duration
    controls
      .start({
        x: -width,
        transition: {
          ease: "linear",
          duration: remainingDuration,
        },
      })
      .then(() => {
        // Reset to 0 and start infinite loop
        controls.set({ x: 0 });
        controls.start({
          x: -width,
          transition: {
            repeat: Infinity,
            repeatType: "loop",
            ease: "linear",
            duration: width / velocity,
          },
        });
      });
  };

  // Handle hover events
  const handleMouseEnter = () => {
    setIsHovered(true);
    startAnimation(speedOnHover);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    startAnimation(speed);
  };

  // Start animation with the base speed
  useEffect(() => {
    if (width > 0) {
      startAnimation(isHovered ? speedOnHover : speed);
    }
  }, [width, speed, speedOnHover, isHovered]);

  return (
    <div
      className={`relative overflow-hidden w-full ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        ref={containerRef}
        animate={controls}
        className="flex"
        style={{ gap: `${gap}px` }}
        initial={{ x: 0 }} // Ensure initial position
      >
        {/* duplicate children for infinite loop */}
        {children}
        {children}
      </motion.div>
    </div>
  );
};
