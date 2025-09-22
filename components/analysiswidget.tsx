"use client";
import React from "react";
import { GlassCard } from "./glasscard";

interface AnalysisWidgetProps {
  title: string;
  subtitle?: string;
  gradient?: "cyan" | "azure";
  children: React.ReactNode;
}

export const AnalysisWidget: React.FC<AnalysisWidgetProps> = ({
  title,
  subtitle,
  gradient = "cyan",
  children,
}) => {
  return (
    <GlassCard
      bgVariant={gradient}
      className="relative p-5 rounded-[24px] min-h-[320px] flex flex-col"
    >
      <div className="mb-3">
        <h3 className="text-sm font-semibold tracking-wide text-white/80 uppercase">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-white/60">{subtitle}</p>}
      </div>
      <div className="flex-1">{children}</div>
    </GlassCard>
  );
};
