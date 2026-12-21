import { kpis } from "@/app/dashboard";
import CallsDashboard from "@/components/CallsDashboard";

const page = () => {
  const serializableKpis = kpis.map(({ Icon: _Icon, ...rest }) => rest);

  return (
    <div className="min-h-screen bg-base-200 p-4 sm:p-6">
      <CallsDashboard initialKpis={serializableKpis} />
    </div>
  );
};

export default page;