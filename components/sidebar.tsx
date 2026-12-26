"use client";

import { ReactNode, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CreditCard,
  Cog,
  HelpCircle,
  DockLeft,
  Grid,
  HeadphoneMic,
  MessageBubble,
  MessageBubblePlus,
} from "@boxicons/react";
import Navbar from "./navbar";
import { CompanyName, CompanyLogo } from "@/lib/constants";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";

interface CallRoom {
  id: string;
  title: string;
  created_at: string;
}

interface SidebarProps {
  children?: ReactNode;
}

const Sidebar = ({ children }: SidebarProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeRoomId = searchParams.get("room");

  const [rooms, setRooms] = useState<CallRoom[]>([]);
  const [creating, setCreating] = useState(false);

  const fetchRooms = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("call_room")
      .select("id, title, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setRooms(data as CallRoom[]);
    }
  }, []);

  useEffect(() => {
    void fetchRooms();

    // Keep sidebar synced when AiAssistant or /assistant auto-creates a room
    const supabase = createClient();
    const channel = supabase
      .channel("call-rooms-sidebar")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "call_room" },
        () => {
          void fetchRooms();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchRooms]);

  const handleNewChat = async () => {
    if (creating) return;
    setCreating(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) return;

      const { data: newRoom, error } = await supabase
        .from("call_room")
        .insert({
          user_id: user.id,
          title: "New Pitch Room",
        })
        .select("id, title, created_at")
        .single();

      if (!error && newRoom) {
        setRooms((prev) => [newRoom as CallRoom, ...prev]);
        router.push(`/assistant?room=${newRoom.id}`);
      }
    } finally {
      setCreating(false);
    }
  };

  const tabs = [
    { Icon: Grid, label: "Dashboard", href: "/", badge: "" },
    { Icon: HeadphoneMic, label: "Call Sheet", href: "/sheet", badge: "" },
  ];

  const bottomTabs = [
    { Icon: Cog, label: "Settings", href: "/settings" },
    {
      Icon: HelpCircle,
      label: "Help & Support",
      href: "https://kelvin-acquah-portfolio.vercel.app/contact",
    },
  ];

  return (
    <div className="drawer lg:drawer-open">
      <input id="my-drawer-4" type="checkbox" className="drawer-toggle" />

      {/* Main Page Content */}
      <div className="drawer-content flex min-h-screen flex-col bg-base-200/40">
        <Navbar />
        <main className="flex-1">{children}</main>
      </div>

      {/* Sidebar Container */}
      <div className="drawer-side z-30 h-screen overflow-hidden">
        <label
          htmlFor="my-drawer-4"
          aria-label="close sidebar"
          className="drawer-overlay"
        />

        {/* Change min-h-full -> h-full and remove justify-between (flex-1 handles spacing) */}
        <div className="flex h-full flex-col border-r border-base-200 bg-base-100 p-4 transition-all duration-300 is-drawer-close:w-20 is-drawer-open:w-64">
          {/* 1. Fixed Top Section: Brand, Main Nav & New Chat */}
          <div className="shrink-0 space-y-6">
            <div className="flex items-center justify-between px-2">
              <Link href="/" className="flex items-center gap-3">
                <div className="rounded-xl bg-primary/10 text-primary">
                  <img src={CompanyLogo} alt="Logo" className="size-6" />
                </div>
                <span className="text-xl font-extrabold tracking-tight text-base-content is-drawer-close:hidden">
                  {CompanyName}
                </span>
              </Link>

              <label
                htmlFor="my-drawer-4"
                aria-label="toggle sidebar"
                className="btn btn-ghost btn-circle btn-xs hidden text-base-content/50 hover:text-base-content md:flex"
              >
                <DockLeft className="size-4" />
              </label>
            </div>

            <ul className="menu menu-sm w-full space-y-1 p-0">
              {tabs.map((tab) => {
                const isActive = pathname === tab.href;
                return (
                  <li key={tab.href}>
                    <Link
                      href={tab.href}
                      className={`${
                        isActive
                          ? "active font-semibold"
                          : "font-medium text-base-content/70 hover:text-base-content"
                      } flex items-center justify-between rounded-xl py-2.5 is-drawer-close:tooltip is-drawer-close:tooltip-right`}
                      data-tip={tab.label}
                    >
                      <div className="flex items-center gap-3">
                        <tab.Icon className="size-5" />
                        <span className="is-drawer-close:hidden">
                          {tab.label}
                        </span>
                      </div>
                      {tab.badge && (
                        <span className="badge badge-sm border-0 bg-success/15 font-bold text-success is-drawer-close:hidden">
                          {tab.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}

              {/* AI Assistant Section */}
              <li className="pt-4 pb-1 is-drawer-close:hidden">
                <span className="px-3 text-xs font-semibold tracking-wider text-base-content/40 uppercase">
                  AI Assistant
                </span>
              </li>

              <li>
                <button
                  type="button"
                  onClick={handleNewChat}
                  disabled={creating}
                  className="flex items-center gap-3 rounded-xl py-2 font-medium text-base-content/70 hover:text-base-content is-drawer-close:tooltip is-drawer-close:tooltip-right"
                  data-tip="New Chat"
                >
                  <MessageBubblePlus className="size-4" />
                  <span className="is-drawer-close:hidden">
                    {creating ? "Creating..." : "New Chat"}
                  </span>
                </button>
              </li>

              <li className="pt-4 pb-1 is-drawer-close:hidden">
                <span className="px-3 text-xs font-light tracking-wider text-base-content/40">
                  History
                </span>
              </li>
            </ul>
          </div>

          {/* 2. Scrollable Middle Section: History Only */}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 is-drawer-close:hidden">
            <ul className="menu menu-sm w-full space-y-1 p-0">
              {rooms.map((room) => {
                const isActive =
                  pathname === "/assistant" && activeRoomId === room.id;
                return (
                  <li key={room.id}>
                    <Link
                      href={`/assistant?room=${room.id}`}
                      className={`${
                        isActive
                          ? "active font-semibold"
                          : "font-medium text-base-content/60 hover:text-base-content"
                      } flex items-center gap-2.5 rounded-xl py-2`}
                      title={room.title}
                    >
                      <MessageBubble className="size-3.5 shrink-0" />
                      <span className="truncate">{room.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* 3. Fixed Bottom Section: Settings & Support */}
          <div className="shrink-0 space-y-4 border-t border-base-200/80 pt-4">
            <ul className="menu menu-sm w-full space-y-1 p-0">
              {bottomTabs.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`${
                        isActive
                          ? "active font-semibold"
                          : "font-medium text-base-content/70 hover:text-base-content"
                      } flex items-center gap-3 rounded-xl py-2 is-drawer-close:tooltip is-drawer-close:tooltip-right`}
                      data-tip={item.label}
                    >
                      <item.Icon className="size-5" />
                      <span className="is-drawer-close:hidden">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
