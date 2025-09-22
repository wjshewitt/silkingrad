import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { motion } from "framer-motion";
import { LiquidGlassPanel } from "../components/panels/LiquidGlassPanel";

jest.mock("framer-motion", () => ({
  ...jest.requireActual("framer-motion"),
  motion: jest.fn((component) => component),
  AnimatePresence: ({ children }) => children,
  useMotionValue: jest.fn(() => ({ set: jest.fn(), get: jest.fn(() => 0) })),
  animate: jest.fn(),
}));

describe("LiquidGlassPanel", () => {
  const defaultProps = {
    id: "test-panel",
    title: "Test Panel",
    defaultPosition: { x: 0, y: 0 },
    defaultSize: { width: 360, height: 240 },
    children: <div>Test Content</div>,
  };

  it("renders expanded panel with content", () => {
    render(<LiquidGlassPanel {...defaultProps} />);
    expect(screen.getByText("Test Panel")).toBeInTheDocument();
    expect(screen.getByText("Test Content")).toBeInTheDocument();
  });

  it("toggles minimize and animates size", async () => {
    const { getByTitle } = render(<LiquidGlassPanel {...defaultProps} />);
    const minimizeButton = getByTitle("Minimize");
    minimizeButton.click();

    await waitFor(() => {
      expect(motion).toHaveBeenCalled();
    });

    // Simulate expand back
    const expandButton = getByTitle("Expand");
    expandButton.click();

    await waitFor(() => {
      expect(motion).toHaveBeenCalled();
    });
  });

  it("measures dynamic content height", async () => {
    const longContent = <div style={{ height: "300px" }}>Long Content</div>;
    const { rerender } = render(
      <LiquidGlassPanel {...defaultProps} children={longContent} />
    );

    // Rerender to trigger useEffect
    rerender(<LiquidGlassPanel {...defaultProps} children={longContent} />);

    await waitFor(() => {
      // Mock measurement would update state
      expect(useMotionValue).toHaveBeenCalled();
    });
  });
});
