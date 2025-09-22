"use client";
import React from "react";

export interface MetricRowData {
  label: string;
  score: number; // 0-100
  descriptor?: string;
}

export const MetricRow: React.FC<MetricRowData> = ({
  label,
  score,
  descriptor,
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const color =
    clamped < 35
      ? "from-emerald-400/80 to-emerald-400/40"
      : clamped < 65
      ? "from-yellow-300/80 to-yellow-300/40"
      : clamped < 85
      ? "from-orange-400/80 to-orange-400/40"
      : "from-red-500/80 to-red-500/40";
  return (
    <div className="flex items-center gap-3">
      <div className="w-40 text-sm text-white/80">{label}</div>
      <div className="relative h-3 flex-1 rounded-full bg-white/10 overflow-hidden">
        <div
          className={`absolute inset-y-0 left-0 bg-gradient-to-r ${color}`}
          style={{ width: `${clamped}%` }}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
          role="progressbar"
        />
        <div className="absolute inset-0 ring-1 ring-white/10 rounded-full pointer-events-none" />
      </div>
      <div className="w-16 text-right text-xs text-white/60">{clamped}%</div>
      {descriptor && (
        <div className="px-2 py-0.5 text-[10px] rounded-full bg-white/10 border border-white/15">
          {descriptor}
        </div>
      )}
    </div>
  );
};
