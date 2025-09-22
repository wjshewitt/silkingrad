"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "./glasscard";
import { RiskGauge } from "./riskgauge";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";

interface AnalysisData {
  political?: {
    risk: number; // 0-100
    factors: {
      name: string;
      value: number;
      description: string;
    }[];
    summary: string;
  };
  environmental?: {
    risk: number;
    factors: {
      name: string;
      value: number;
      description: string;
    }[];
    summary: string;
  };
  transport?: {
    risk: number;
    factors: {
      name: string;
      value: number;
      description: string;
    }[];
    summary: string;
  };
}

interface AnalysisTabProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  color: string;
  data?: AnalysisData[keyof AnalysisData];
  isActive: boolean;
  onClick: () => void;
}

const AnalysisTab: React.FC<AnalysisTabProps> = ({
  id,
  title,
  icon,
  color,
  data,
  isActive,
  onClick,
}) => (
  <motion.button
    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
      isActive
        ? `bg-${color}/20 border border-${color}/40 text-white`
        : "text-white/60 hover:text-white/80 hover:bg-white/5"
    }`}
    onClick={onClick}
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
  >
    <span className={`text-${color}`}>{icon}</span>
    <span className="text-sm font-medium">{title}</span>
    {data?.risk !== undefined && (
      <span
        className={`text-xs px-2 py-0.5 rounded-full ${
          data.risk > 66
            ? "bg-red-500/20 text-red-300"
            : data.risk > 33
            ? "bg-amber-500/20 text-amber-300"
            : "bg-green-500/20 text-green-300"
        }`}
      >
        {data.risk > 66 ? "High" : data.risk > 33 ? "Medium" : "Low"} Risk
      </span>
    )}
  </motion.button>
);

const AnalysisContent: React.FC<{
  data: NonNullable<AnalysisData[keyof AnalysisData]>;
  color: string;
}> = ({ data, color }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className="space-y-4"
  >
    {/* Risk Overview */}
    <div className="flex items-center justify-between">
      <div>
        <h4 className="text-lg font-semibold text-white">Risk Assessment</h4>
        <p className="text-sm text-white/60 mt-1">{data.summary}</p>
      </div>
      <RiskGauge value={data.risk} size={80} />
    </div>

    {/* Risk Factors */}
    <div className="space-y-3">
      <h5 className="text-sm font-medium text-white/80">Key Factors</h5>
      <div className="space-y-2">
        {data.factors.map((factor, index) => (
          <div key={index} className="glass-card rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-white">
                {factor.name}
              </span>
              <span
                className={`text-xs px-2 py-1 rounded-full ${
                  factor.value > 66
                    ? "bg-red-500/20 text-red-300"
                    : factor.value > 33
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-green-500/20 text-green-300"
                }`}
              >
                {factor.value > 66
                  ? "High"
                  : factor.value > 33
                  ? "Medium"
                  : "Low"}
              </span>
            </div>
            <p className="text-xs text-white/60">{factor.description}</p>
            {/* Progress bar */}
            <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className={`h-full bg-gradient-to-r from-${color} to-${color}/60`}
                initial={{ width: 0 }}
                animate={{ width: `${factor.value}%` }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  </motion.div>
);

export const AnalysisTabs: React.FC<{
  data?: AnalysisData;
  className?: string;
}> = ({ data, className = "" }) => {
  const [activeTab, setActiveTab] = useState<string>("political");
  const { boundaryPolygon } = usePolygonStoreClient();

  const tabs = [
    {
      id: "political",
      title: "Political",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2L2 7V12C2 16.5 4.23 20.68 12 22C19.77 20.68 22 16.5 22 12V7L12 2Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 11V16M12 8H12.01"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
      color: "electric",
    },
    {
      id: "environmental",
      title: "Environmental",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2L3 7V12C3 16.5 6.2 20.68 12 22C17.8 20.68 21 16.5 21 12V7L12 2Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 7V12M12 16H12.01"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
      color: "emerald",
    },
    {
      id: "transport",
      title: "Transport",
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 7H19C20.1 7 21 7.9 21 9V18C21 19.1 20.1 20 19 20H5C3.9 20 3 19.1 3 18V9C3 7.9 3.9 7 5 7Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M7 11H10L12 13L14 11H17"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
      color: "azure",
    },
  ] as const;

  return (
    <GlassCard className={`p-6 ${className}`}>
      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6 border-b border-white/10">
        {tabs.map((tab) => (
          <AnalysisTab
            key={tab.id}
            {...tab}
            data={data?.[tab.id]}
            isActive={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          />
        ))}
      </div>

      {/* Tab Content */}
      <div className="min-h-[300px]">
        <AnimatePresence mode="wait">
          {activeTab === "political" && data?.political && (
            <AnalysisContent
              key="political"
              data={data.political}
              color="electric"
            />
          )}
          {activeTab === "environmental" && data?.environmental && (
            <AnalysisContent
              key="environmental"
              data={data.environmental}
              color="emerald"
            />
          )}
          {activeTab === "transport" && data?.transport && (
            <AnalysisContent
              key="transport"
              data={data.transport}
              color="azure"
            />
          )}

          {/* No data state */}
          {(!boundaryPolygon ||
            !data ||
            !data[activeTab as keyof AnalysisData]) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center h-[300px] text-center"
            >
              <h4 className="text-lg font-medium text-white mb-2">
                {!boundaryPolygon
                  ? "No Site Boundary Defined"
                  : "No Analysis Data Available"}
              </h4>
              <p className="text-sm text-white/60 max-w-md">
                {!boundaryPolygon
                  ? "Draw a site boundary to generate detailed analysis for this location."
                  : "Analysis data is being processed for this site. Please check back later."}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GlassCard>
  );
};
