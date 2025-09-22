"use client";

import React from "react";

type Tone = "light" | "dark";

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  variant?: "default" | "danger" | "primary";
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  tone,
  variant = "default",
  className = "",
  children,
  ...rest
}) => {
  const subtle = tone === "light" ? "bg-black/10 hover:bg-black/15" : "bg-white/10 hover:bg-white/20";
  const danger = "bg-red-500/20 hover:bg-red-500/30 text-red-300";
  const primary = "bg-electric/20 hover:bg-electric/30 text-white";

  const base = `px-3 py-2 text-sm text-left rounded-none transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-electric/40 ${
    variant === "danger" ? danger : variant === "primary" ? primary : subtle
  }`;

  return (
    <button className={`${base} ${className}`} {...rest}>
      {children}
    </button>
  );
};

export default GlassButton;
