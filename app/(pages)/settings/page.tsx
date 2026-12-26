import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import SettingsForm from "@/components/SettingsForm";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: settings } = await supabase
    .from("settings")
    .select(
      "full_name, email, avatar_url, daily_target, weekly_target, monthly_target, yearly_target",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-base-content/60">
          Manage your account details and APE targets used by your dashboard
          gauges.
        </p>
      </div>

      <SettingsForm
        userId={user.id}
        initialValues={{
          full_name:
            settings?.full_name ??
            (user.user_metadata?.full_name as string | undefined) ??
            "",
          email: settings?.email ?? user.email ?? "",
          avatar_url: settings?.avatar_url ?? null,
          daily_target: Number(settings?.daily_target ?? 0),
          weekly_target: Number(settings?.weekly_target ?? 0),
          monthly_target: Number(settings?.monthly_target ?? 0),
          yearly_target: Number(settings?.yearly_target ?? 0),
        }}
      />
    </main>
  );
}