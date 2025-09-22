"use client";

import React from "react";

interface PanelSectionProps {
  title?: string;
  children: React.ReactNode;
  divideTop?: boolean;
  className?: string;
}

export const PanelSection: React.FC<PanelSectionProps> = ({
  title,
  children,
  divideTop,
  className = "",
}) => {
  return (
    <section className={`${divideTop ? "pt-2 mt-2 border-t border-white/10" : ""} ${className}`}>
      {title && (
        <h4 className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-2">
          {title}
        </h4>
      )}
      {children}
    </section>
  );
};

export default PanelSection;
