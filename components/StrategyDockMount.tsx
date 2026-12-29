"use client";
import dynamic from "next/dynamic";
const StrategyDock = dynamic(() => import("@/components/StrategyDock"), { ssr: false });
export default function StrategyDockMount() {
  return <StrategyDock />;
}
