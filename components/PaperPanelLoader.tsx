"use client";
import dynamic from "next/dynamic";
const PaperPanel = dynamic(() => import("@/components/PaperPanel"), { ssr: false });
export default function PaperPanelLoader({ coins }: { coins: Parameters<typeof import("@/components/PaperPanel").default>[0]["coins"] }) {
  return <PaperPanel coins={coins} />;
}
