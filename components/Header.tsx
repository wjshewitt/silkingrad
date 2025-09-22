"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import type { ReactNode } from "react";

export default function Header({
  className = "",
  rightItems,
}: {
  className?: string;
  rightItems?: ReactNode;
}) {
  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`sticky top-4 z-50 ${className}`}
      aria-label="Main navigation"
    >
      <nav className="w-full glass-card bg-gradient-to-r from-black/60 via-black/40 to-electric/10 px-5 py-3 rounded-[24px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-b from-electric/80 to-azure/80 shadow-md shadow-electric/30" />
            <div className="text-xl font-semibold tracking-tight">
              <span className="text-gradient drop-shadow-[0_2px_12px_rgba(0,212,255,0.45)]">
                LandVision
              </span>
            </div>
          </div>
          <ul className="flex items-center gap-2 text-sm">
            {rightItems}
            {[
              { href: "#projects", label: "Projects" },
              { href: "#profile", label: "Profile" },
              { href: "#dictionary", label: "Dictionary" },
            ].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="btn-glass rounded-xl px-4 py-2 text-white/90 hover:text-white hover:drop-shadow-[0_0_10px_rgba(0,212,255,0.6)]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </motion.header>
  );
}
