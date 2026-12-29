"use client";
import dynamic from "next/dynamic";
const LiveTracker = dynamic(() => import("@/components/LiveTracker"), { ssr: false });
export default function LiveTrackerLoader() {
  return <LiveTracker />;
}
