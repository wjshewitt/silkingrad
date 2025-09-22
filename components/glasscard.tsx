"use client";
import { motion } from "framer-motion";
import clsx from "clsx";
import React from "react";

interface GlassCardProps {
  className?: string;
  children?: React.ReactNode;
  pulse?: boolean;
  bgVariant?: "cyan" | "azure" | "neutral";
  tone?: "light" | "dark"; // on-map contrast tone
}

export const GlassCard: React.FC<GlassCardProps> = ({
  className,
  children,
  pulse,
  bgVariant = "neutral",
  tone,
}) => {
  const bg =
    bgVariant === "neutral"
      ? "bg-white/5"
      : bgVariant === "cyan"
      ? "bg-panel-cyan"
      : "bg-panel-azure";

  const toneClasses =
    tone === "light"
      ? "bg-white/85 text-black border border-black/10 shadow-[0_4px_18px_rgba(0,0,0,0.08)]"
      : tone === "dark"
      ? "bg-black/60 text-white border border-white/20 shadow-[0_6px_24px_rgba(0,0,0,0.35)]"
      : "";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={clsx(
        "relative glass-card overflow-hidden",
        tone ? toneClasses : bg,
        pulse && "ring-1 ring-electric/40",
        className
      )}
    >
      {/* Subtle inner gradient glow */}
      <div className="pointer-events-none absolute inset-0 opacity-50 mix-blend-screen">
        <div className="absolute -top-40 -left-40 h-80 w-80 rounded-full bg-electric/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-80 w-80 rounded-full bg-azure/20 blur-3xl" />
      </div>
      {children}
    </motion.div>
  );
};
