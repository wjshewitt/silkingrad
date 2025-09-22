"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";

interface ResizablePanelProps {
  children: React.ReactNode;
  defaultPosition: { x: number; y: number };
  defaultSize: { width: number; height: number };
  className?: string;
  panelId: string;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  onPositionChange?: (pos: { x: number; y: number }) => void;
}

// Reverted: simple draggable panel; resizing scrapped
export const ResizablePanel: React.FC<
  ResizablePanelProps & { styleOverride?: React.CSSProperties }
> = ({
  children,
  defaultPosition,
  defaultSize,
  className = "",
  panelId,
  styleOverride,
  onPositionChange,
}) => {
  const [position, setPosition] = useState({ x: 0, y: 0 }); // Relative
  const [size] = useState({ width: "100%", height: "100%" }); // Fill parent
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedData = localStorage.getItem(`panel-${panelId}`);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        if (parsed.position) {
          setPosition(parsed.position);
          try { onPositionChange?.(parsed.position); } catch {}
        }
      } catch (error) {
        console.warn(`Failed to parse saved panel data for ${panelId}:`, error);
      }
    }
  }, [panelId]);

  const savePanelData = useCallback(() => {
    localStorage.setItem(
      `panel-${panelId}`,
      JSON.stringify({ position, size })
    );
  }, [panelId, position, size]);

  const handleDragStart = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      // Only drag when starting on a .drag-handle element
      if (!target.closest(".drag-handle")) return;

      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      });
      e.preventDefault();
      e.stopPropagation(); // Prevent map from capturing drag events
    },
    [position]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      const rawX = e.clientX - dragOffset.x;
      const rawY = e.clientY - dragOffset.y;

      const maxX = window.innerWidth - (panelRef.current?.offsetWidth || 360);
      const maxY = window.innerHeight - (panelRef.current?.offsetHeight || 240);

      const x = Math.max(0, Math.min(rawX, maxX));
      const y = Math.max(0, Math.min(rawY, maxY));
      setPosition({ x, y });
      try { onPositionChange?.({ x, y }); } catch {}
    },
    [isDragging, dragOffset, onPositionChange]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    savePanelData();
  }, [savePanelData]);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "none";
      document.body.style.cursor = "grabbing";
    } else {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return (
    <div
      ref={panelRef}
      className={`panel-overlay ${className} relative ${
        // Changed to relative for inner
        isDragging ? "cursor-grabbing" : ""
      }`}
      style={{
        ...styleOverride,
        width: size.width,
        height: size.height,
        zIndex: isDragging ? 1000 : 30,
      }}
      onMouseDown={handleDragStart}
    >
      {children}
    </div>
  );
};
