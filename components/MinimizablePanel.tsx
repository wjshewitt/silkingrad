"use client";

import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ResizablePanel } from "./ResizablePanel";

interface MinimizablePanelProps {
  children: React.ReactNode;
  title: string;
  defaultPosition: { x: number; y: number };
  defaultSize: { width: number; height: number };
  className?: string;
  panelId: string;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  icon?: React.ReactNode;
  onMinimize?: (isMinimized: boolean) => void;
  canMinimize?: boolean;
  canClose?: boolean;
  onClose?: () => void;
  tone?: "light" | "dark";
}

const minimizedHeight = 40;
const minimizedWidth = 200;

export const MinimizablePanel: React.FC<MinimizablePanelProps> = ({
  children,
  title,
  defaultPosition,
  defaultSize,
  className = "",
  panelId,
  minWidth = 360,
  minHeight = 240,
  maxWidth = 800,
  maxHeight = 600,
  icon,
  onMinimize,
  canMinimize = true,
  canClose = false,
  onClose,
  tone,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [expandedSize, setExpandedSize] = useState(defaultSize);
  const [expandedPosition, setExpandedPosition] = useState(defaultPosition);

  // Load saved minimized state
  useEffect(() => {
    const savedState = localStorage.getItem(`panel-minimized-${panelId}`);
    if (savedState) {
      try {
        const {
          isMinimized: savedMinimized,
          expandedSize: savedSize,
          expandedPosition: savedPos,
        } = JSON.parse(savedState);
        setIsMinimized(savedMinimized);
        if (savedSize) setExpandedSize(savedSize);
        if (savedPos) setExpandedPosition(savedPos);
      } catch (error) {
        console.warn(`Failed to parse minimized state for ${panelId}:`, error);
      }
    }
  }, [panelId]);

  // Save minimized state
  const saveMinimizedState = useCallback(() => {
    localStorage.setItem(
      `panel-minimized-${panelId}`,
      JSON.stringify({
        isMinimized,
        expandedSize,
        expandedPosition,
      })
    );
  }, [panelId, isMinimized, expandedSize, expandedPosition]);

  const handleMinimizeToggle = useCallback(() => {
    const newMinimized = !isMinimized;
    setIsMinimized(newMinimized);
    onMinimize?.(newMinimized);

    // Save state after a short delay to ensure state is updated
    setTimeout(saveMinimizedState, 100);
  }, [isMinimized, onMinimize, saveMinimizedState]);

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      // Only trigger on header area
      const target = e.target as HTMLElement;
      if (target.closest(".panel-header") && canMinimize) {
        e.preventDefault();
        e.stopPropagation();
        handleMinimizeToggle();
      }
    },
    [handleMinimizeToggle, canMinimize]
  );

  const currentSize = isMinimized
    ? { width: minimizedWidth, height: minimizedHeight }
    : expandedSize;

  return (
    <ResizablePanel
      defaultPosition={expandedPosition}
      defaultSize={currentSize}
      className={`${className} ${isMinimized ? "minimized-panel" : ""}`}
      panelId={panelId}
      minWidth={isMinimized ? minimizedWidth : minWidth}
      minHeight={isMinimized ? minimizedHeight : minHeight}
      maxWidth={isMinimized ? minimizedWidth : maxWidth}
      maxHeight={isMinimized ? minimizedHeight : maxHeight}
    >
      <div
        className={`h-full flex flex-col backdrop-blur-xl rounded-[24px] shadow-floating overflow-hidden ${
          tone === "light"
            ? "bg-white/85 text-black border border-black/10"
            : "bg-white/5 text-white border border-white/10"
        }`}
        onDoubleClick={handleDoubleClick}
      >
        {/* Panel Header */}
        <div className="panel-header flex items-center justify-between p-3 border-b border-white/10 min-h-[40px] drag-handle cursor-grab active:cursor-grabbing">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {icon && (
              <div className="text-electric flex-shrink-0 text-sm">{icon}</div>
            )}
            <h3 className="text-sm font-medium text-white/90 truncate">
              {title}
            </h3>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {canMinimize && (
              <button
                onClick={handleMinimizeToggle}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleMinimizeToggle();
                  }
                }}
                role="button"
                aria-label={isMinimized ? "Expand panel" : "Minimize panel"}
                aria-expanded={!isMinimized}
                className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/60 hover:text-white transition-all"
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
            )}
            {canClose && (
              <button
                onClick={onClose}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onClose?.();
                  }
                }}
                role="button"
                aria-label="Close panel"
                className="w-5 h-5 rounded-full bg-red-500/20 hover:bg-red-500/30 flex items-center justify-center text-red-400 hover:text-red-300 transition-all"
                title="Close"
              >
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path
                    d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Panel Content */}
        <AnimatePresence mode="wait">
          {!isMinimized && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="flex-1 overflow-hidden"
            >
              <div className="h-full overflow-hidden">{children}</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Minimized state indicator */}
        {isMinimized && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-center h-0 relative"
          >
            <div className="absolute top-1 w-6 h-0.5 bg-gradient-to-r from-transparent via-electric to-transparent opacity-60 rounded-full"></div>
          </motion.div>
        )}
      </div>
    </ResizablePanel>
  );
};
