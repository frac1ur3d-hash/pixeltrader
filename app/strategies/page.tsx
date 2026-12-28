import { getSessionUser } from "@/lib/auth";
import StrategiesClient from "@/components/StrategiesClient";

export default async function StrategiesPage() {
  const user = await getSessionUser();
  return <StrategiesClient isPro={!!user?.is_pro} />;
}
