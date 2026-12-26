"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDownLeftStrokeSquare } from "@boxicons/react";

type ExportRange = "today" | "week" | "month" | "custom";

function getCurrentYearMonth() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${now.getFullYear()}-${month}`;
}

export function ExportMenu() {
  const [open, setOpen] = useState(false);
  const [customMonth, setCustomMonth] = useState(getCurrentYearMonth);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function buildExportUrl(range: ExportRange) {
    const params = new URLSearchParams({ range });
    if (range === "custom") {
      params.set("month", customMonth);
    }
    return `/api/export?${params.toString()}`;
  }

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-content"
      >
        <ArrowDownLeftStrokeSquare className="size-3.5" />
        Export
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-base-300 bg-base-100 p-2 shadow-lg">
          <div className="flex flex-col text-xs">
            <Link
              href={buildExportUrl("today")}
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 hover:bg-base-200"
            >
              Data for today
            </Link>

            <Link
              href={buildExportUrl("week")}
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 hover:bg-base-200"
            >
              Data for 1 week (5 working days)
            </Link>

            <Link
              href={buildExportUrl("month")}
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 hover:bg-base-200"
            >
              Data for 1 month (current month)
            </Link>

            <div className="my-1.5 border-t border-base-200" />

            <div className="space-y-2 px-3 py-2">
              <label
                htmlFor="custom-export-month"
                className="block font-medium text-base-content/80"
              >
                Custom month
              </label>
              <input
                id="custom-export-month"
                type="month"
                value={customMonth}
                onChange={(e) => setCustomMonth(e.target.value)}
                className="w-full rounded-lg border border-base-300 bg-base-100 px-2.5 py-1.5 text-xs"
              />
              <Link
                href={buildExportUrl("custom")}
                onClick={() => setOpen(false)}
                className="block w-full rounded-lg bg-primary px-3 py-1.5 text-center font-medium text-primary-content"
              >
                Export {customMonth || "selected month"}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
