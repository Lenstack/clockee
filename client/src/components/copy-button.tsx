"use client";
import { useState } from "react";
import { Copy, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface CopyButtonProps {
  value: string;
  copiedDuration?: number; // ms
  disabled?: boolean;
}

export function CopyButton({
  value,
  copiedDuration = 1500,
  disabled = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.info("Copied to clipboard", { position: "bottom-right" });
      setTimeout(() => {
        setCopied(false);
      }, copiedDuration);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      size="icon-xs"
      onClick={handleCopy}
      disabled={disabled}
      aria-label={copied ? "Copied" : "Copy"}
    >
      {copied ? (
        <CheckCheck className="h-4 w-4" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </Button>
  );
}
