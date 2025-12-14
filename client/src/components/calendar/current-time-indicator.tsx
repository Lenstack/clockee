"use client";

import { useEffect, useState } from "react";

export function CurrentTimeIndicator() {
  const [position, setPosition] = useState(0);

  useEffect(() => {
    const updatePosition = () => {
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const totalMinutes = hours * 60 + minutes;

      // Each hour is 64px (h-16), so calculate position
      const pixelPosition = (totalMinutes / 60) * 64;
      setPosition(pixelPosition);
    };

    // Update immediately
    updatePosition();

    // Update every minute
    const interval = setInterval(updatePosition, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="absolute left-0 right-0 z-20 flex items-center"
      style={{ top: `${position}px` }}
    >
      <div className="h-2 w-2 rounded-full bg-red-500" />
      <div className="h-0.5 flex-1 bg-red-500" />
    </div>
  );
}
