import React, { useState } from "react";
import { LuCopy, LuCheck } from "react-icons/lu";

const CopyToClipboardButton = ({ text, tooltip = "Copy to clipboard", timeout = 1500, className = "" }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (!text) return;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), timeout);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <button
      type="button"
      className={`btn btn-link btn-sm p-0 text-body-secondary ${className}`}
      onClick={handleCopy}
      title={copied ? "Copied!" : tooltip}
      aria-label={copied ? "Copied" : tooltip}
      disabled={!text}
    >
      {copied ? <LuCheck className="text-success" aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
    </button>
  );
};

export default CopyToClipboardButton;
