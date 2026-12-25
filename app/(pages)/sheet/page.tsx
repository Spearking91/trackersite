
import { kpis } from "@/app/api/sales-ai/data";
import CallsDashboard from "@/components/CallsDashboard";

const sheet = () => {
  const serializableKpis = kpis.map(({ Icon: _Icon, ...rest }) => rest);

  return (
    <div className="min-h-screen bg-base-200 p-4 sm:p-6">
      <CallsDashboard initialKpis={serializableKpis} />
    </div>
  );
};

export default sheet;