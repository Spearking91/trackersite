"use client";

import { useState } from "react";
import { createClient } from "@/utils/supabase/client";

type SettingsValues = {
  full_name: string;
  email: string;
  avatar_url: string | null;
  daily_target: number;
  weekly_target: number;
  monthly_target: number;
  yearly_target: number;
};

export default function SettingsForm({
  userId,
  initialValues,
}: {
  userId: string;
  initialValues: SettingsValues;
}) {
  const [form, setForm] = useState<SettingsValues>(initialValues);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    initialValues.avatar_url,
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setAvatarFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      let avatarUrl = form.avatar_url;

      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop()?.toLowerCase() || "png";
        const filePath = `${userId}/avatar.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, avatarFile, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from("avatars")
          .getPublicUrl(filePath);

        avatarUrl = `${publicData.publicUrl}?t=${Date.now()}`;
      }

      const authUpdates: {
        email?: string;
        data?: { full_name: string; avatar_url: string | null };
      } = {
        data: { full_name: form.full_name, avatar_url: avatarUrl },
      };
      if (form.email && form.email !== initialValues.email) {
        authUpdates.email = form.email;
      }

      const { error: authError } = await supabase.auth.updateUser(authUpdates);
      if (authError) throw authError;

      const { error: dbError } = await supabase.from("settings").upsert(
        {
          user_id: userId,
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          avatar_url: avatarUrl,
          daily_target: Number(form.daily_target) || 0,
          weekly_target: Number(form.weekly_target) || 0,
          monthly_target: Number(form.monthly_target) || 0,
          yearly_target: Number(form.yearly_target) || 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (dbError) throw dbError;

      setForm((prev) => ({ ...prev, avatar_url: avatarUrl }));
      setAvatarFile(null);
      setMessage(
        form.email !== initialValues.email
          ? "Settings saved. Check your inbox to confirm your new email address."
          : "Settings saved.",
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-4 rounded-3xl border border-base-300/50 bg-base-100 p-6">
        <h2 className="text-sm font-semibold">Profile</h2>

        <div className="flex items-center gap-4">
          <img
            src={previewUrl || "/images/default-avatar.png"}
            alt="Profile preview"
            className="h-16 w-16 rounded-full border border-base-300 object-cover"
          />
          <label className="cursor-pointer rounded-full border border-base-300 px-3.5 py-2 text-xs font-medium hover:bg-base-200">
            Change photo
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Full name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
              required
            />
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-3xl border border-base-300/50 bg-base-100 p-6">
        <h2 className="text-sm font-semibold">APE Targets</h2>
        <p className="text-xs text-base-content/60">
          Used as the 100% goal for your APE gauge chart.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium">
              Daily target (APE)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.daily_target}
              onChange={(e) =>
                setForm({ ...form, daily_target: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Weekly target (APE)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.weekly_target}
              onChange={(e) =>
                setForm({ ...form, weekly_target: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Monthly target (APE)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.monthly_target}
              onChange={(e) =>
                setForm({ ...form, monthly_target: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">
              Yearly target (APE)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.yearly_target}
              onChange={(e) =>
                setForm({ ...form, yearly_target: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-base-300 bg-base-100 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {message && <p className="text-sm text-success">{message}</p>}
      {errorMsg && <p className="text-sm text-error">{errorMsg}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-content disabled:opacity-60"
      >
        {saving ? "Saving..." : "Save settings"}
      </button>
    </form>
  );
}