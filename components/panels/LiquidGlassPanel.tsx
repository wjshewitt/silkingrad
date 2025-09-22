"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  animate,
} from "framer-motion";
import { ResizablePanel } from "../ResizablePanel";
import { GlassCard } from "../glasscard";

type Tone = "light" | "dark";

interface LiquidGlassPanelProps {
  id: string;
  title: string;
  defaultPosition: { x: number; y: number };
  defaultSize: { width: number; height: number };
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  className?: string;
  actions?: React.ReactNode;
  tone?: Tone;
  children: React.ReactNode;
}

export const LiquidGlassPanel: React.FC<LiquidGlassPanelProps> = ({
  id,
  title,
  defaultPosition,
  defaultSize,
  minWidth = 360,
  minHeight = 240,
  maxWidth = 800,
  maxHeight = 600,
  className = "",
  actions,
  tone,
  children,
}) => {
  const minimizedKey = useMemo(() => `panel-minimized-${id}` as const, [id]);
  const [isMinimized, setIsMinimized] = useState(false);
  const [expandedSize, setExpandedSize] = useState(defaultSize);
  const [panelPosition, setPanelPosition] = useState(defaultPosition);

  const animatedWidth = useMotionValue(expandedSize.width);
  const animatedHeight = useMotionValue(expandedSize.height);
  const contentRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState(defaultSize.height);

  useEffect(() => {
    const saved = localStorage.getItem(minimizedKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed.isMinimized === "boolean")
          setIsMinimized(parsed.isMinimized);
        if (parsed.expandedSize) setExpandedSize(parsed.expandedSize);
      } catch {}
    }
  }, [minimizedKey]);

  const save = useCallback(
    (next: boolean) => {
      localStorage.setItem(
        minimizedKey,
        JSON.stringify({ isMinimized: next, expandedSize })
      );
    },
    [expandedSize, minimizedKey]
  );

  const toggleMinimize = useCallback(() => {
    const next = !isMinimized;
    setIsMinimized(next);
    const targetWidth = next
      ? Math.max(200, minWidth || 360)
      : expandedSize.width;
    const targetHeight = next ? 40 : measuredHeight;
    animate(animatedWidth, targetWidth, { duration: 0.2, ease: "easeInOut" });
    animate(animatedHeight, targetHeight, { duration: 0.2, ease: "easeInOut" });
    setTimeout(() => save(next), 50);
  }, [
    isMinimized,
    save,
    minWidth,
    expandedSize,
    measuredHeight,
    animatedWidth,
    animatedHeight,
  ]);

  // Measure content height when expanded
  useEffect(() => {
    if (!isMinimized && contentRef.current) {
      const height = contentRef.current.scrollHeight;
      setMeasuredHeight(height);
      animatedHeight.set(height);
      setExpandedSize((prev) => ({ ...prev, height }));
    }
  }, [isMinimized, children, animatedHeight]);

  return (
    <motion.div
      layout
      style={{
        width: animatedWidth,
        height: animatedHeight,
        left: panelPosition.x,
        top: panelPosition.y,
      }}
      animate={isMinimized ? "minimized" : "expanded"}
      variants={{
        expanded: { scale: 1 },
        minimized: { scale: 1 },
      }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="absolute"
    >
      <ResizablePanel
        panelId={id}
        defaultPosition={{ x: 0, y: 0 }} // Relative positioning inside motion.div
        defaultSize={{ width: 1, height: 1 }} // Dummy, since animated outside
        className={className}
        styleOverride={{
          // Pass animated styles if needed, but since outer is animated
          position: "relative",
        }}
        onPositionChange={(pos) => setPanelPosition(pos)}
      >
        <GlassCard
          tone={tone}
          className="rounded-[24px] overflow-hidden p-0 panel-content"
        >
          <div className="panel-header flex items-center justify-between px-3 py-2 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-medium truncate">{title}</h3>
            </div>
            <div className="flex items-center gap-1">
              {actions}
              <button
                onClick={toggleMinimize}
                aria-label={isMinimized ? "Expand panel" : "Minimize panel"}
                aria-expanded={!isMinimized}
                className="w-5 h-5 bg-white/10 hover:bg-white/20 text-white/70 hover:text-white rounded-none flex items-center justify-center panel-content"
                title={isMinimized ? "Expand" : "Minimize"}
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  fill="none"
                  className={`transition-transform ${
                    isMinimized ? "rotate-180" : ""
                  }`}
                >
                  <path
                    d="M2.5 3.75L5 6.25L7.5 3.75"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          <AnimatePresence initial={false} mode="wait">
            {!isMinimized && (
              <motion.div
                ref={contentRef}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="p-3 overflow-hidden"
              >
                {children}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom drag grip */}
          <div className="px-3 pb-2 pt-1">
            <div
              className="drag-handle mx-auto w-10 h-1.5 bg-white/20 hover:bg-white/40 transition-colors cursor-grab active:cursor-grabbing"
              aria-label="Drag panel"
              title="Drag"
            />
          </div>
        </GlassCard>
      </ResizablePanel>
    </motion.div>
  );
};

export default LiquidGlassPanel;
