"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";

type AvatarProfile = {
  avatarUrl: string | null;
  displayName: string;
};

const Avatar = () => {
  const [supabase] = useState(createClient);
  const [profile, setProfile] = useState<AvatarProfile>({
    avatarUrl: null,
    displayName: "User",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadAvatar = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user || !active) {
          if (active) setLoading(false);
          return;
        }

        const { data: settings } = await supabase
          .from("settings")
          .select("avatar_url, full_name")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;

        const displayName =
          settings?.full_name?.trim() ||
          (user.user_metadata?.full_name as string | undefined) ||
          user.email ||
          "User";

        setProfile({
          avatarUrl: settings?.avatar_url?.trim() || null,
          displayName,
        });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAvatar();

    // Optional: reflect profile/avatar updates made on /settings immediately
    const channel = supabase
      .channel("avatar-settings-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "settings" },
        () => loadAvatar(),
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const initials = profile.displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="avatar">
      <div className="w-10 rounded-full">
        {loading ? (
          <div className="h-full w-full animate-pulse bg-base-300" />
        ) : profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={`${profile.displayName} avatar`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-primary/15 text-xs font-semibold text-primary">
            {initials || "U"}
          </div>
        )}
      </div>
    </div>
  );
};

export default Avatar;