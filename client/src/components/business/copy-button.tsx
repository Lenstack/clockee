/**
 * Copy Button
 * 
 * Accessible button that copies text to clipboard with visual feedback.
 */

"use client";

import { useState } from "react";
import { Copy, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export interface CopyButtonProps {
  /** Text to copy to clipboard */
  value: string;
  /** Duration to show "copied" state (ms) */
  copiedDuration?: number;
  /** Disabled state */
  disabled?: boolean;
  /** Optional className */
  className?: string;
}

export function CopyButton({
  value,
  copiedDuration = 1500,
  disabled = false,
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (disabled) return;
    
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.info("Copied to clipboard", { position: "bottom-right" });
      setTimeout(() => {
        setCopied(false);
      }, copiedDuration);
    } catch (err) {
      console.error("Failed to copy:", err);
      toast.error("Failed to copy", { position: "bottom-right" });
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-xs"
      onClick={handleCopy}
      disabled={disabled}
      aria-label={copied ? "Copied" : "Copy to clipboard"}
      className={className}
    >
      {copied ? (
        <CheckCheck className="h-4 w-4" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </Button>
  );
}

export default CopyButton;
