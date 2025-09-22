"use client";

import React from "react";
import Link from "next/link";

interface NavigationButtonProps {
  href: string;
  direction: "back" | "forward";
  label: string;
  className?: string;
}

export const NavigationButton: React.FC<NavigationButtonProps> = ({
  href,
  direction,
  label,
  className = "",
}) => {
  const arrow = direction === "back" ? "←" : "→";

  return (
    <Link
      href={href}
      className={`glass-card bg-white/5 backdrop-blur-xl px-3 py-1.5 rounded-[16px] text-white/90 hover:bg-white/10 transition-all duration-200 border border-white/10 flex items-center gap-1.5 text-sm ${className}`}
    >
      <span className="text-xs">{arrow}</span>
      <span>{label}</span>
    </Link>
  );
};
