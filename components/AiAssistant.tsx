"use client";

import { createClient } from "@/utils/supabase/client";
import {
  CaretBigRight,
  ExpandLeft,
  Microphone,
  Paperclip,
} from "@boxicons/react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";

interface SalesPitchRow {
  id: string;
  user_id: string;
  room_id: string | null;
  prompt: string;
  status: "pending" | "processing" | "completed" | "failed";
  answer: string | null;
  error_message: string | null;
}

interface AiAssistantProps {
  roomId?: string | null;
}

const AiAssistant = ({ roomId: propRoomId }: AiAssistantProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = propRoomId ?? searchParams.get("room");

  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePitchIdRef = useRef<string | null>(null);
  const submitSeqRef = useRef(0);

  const getSupabase = useCallback(() => {
    if (!supabaseRef.current) {
      supabaseRef.current = createClient();
    }
    return supabaseRef.current;
  }, []);

  const cleanupSubscription = useCallback((clearActiveId = true) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (channelRef.current) {
      const supabase = supabaseRef.current;
      if (supabase) {
        void supabase.removeChannel(channelRef.current);
      } else {
        void channelRef.current.unsubscribe();
      }
      channelRef.current = null;
    }
    if (clearActiveId) {
      activePitchIdRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cleanupSubscription(true);
    };
  }, [cleanupSubscription]);

  const applyPitchUpdate = useCallback(
    (row: SalesPitchRow, seq: number) => {
      if (seq !== submitSeqRef.current) return;
      if (row.id !== activePitchIdRef.current) return;

      if (row.status === "completed") {
        setAnswer(row.answer ?? "");
        setError("");
        setLoading(false);
        cleanupSubscription(true);
      } else if (row.status === "failed" || row.error_message) {
        setError(row.error_message || "Failed to generate pitch.");
        setAnswer("");
        setLoading(false);
        cleanupSubscription(true);
      }
    },
    [cleanupSubscription],
  );

  // Load latest completed response when switching call rooms
  useEffect(() => {
    const seq = ++submitSeqRef.current;
    cleanupSubscription(true);
    setAnswer("");
    setError("");
    setLoading(false);

    if (!roomId) return;

    const supabase = getSupabase();
    void (async () => {
      const { data } = await supabase
        .from("sales_pitches")
        .select("answer, error_message, status")
        .eq("room_id", roomId)
        .in("status", ["completed", "failed"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (seq !== submitSeqRef.current || !data) return;

      if (data.status === "completed") {
        setAnswer(data.answer ?? "");
      } else if (data.status === "failed") {
        setError(data.error_message || "Failed to generate pitch.");
      }
    })();
  }, [roomId, cleanupSubscription, getSupabase]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || loading) return;

    const seq = ++submitSeqRef.current;
    cleanupSubscription(true);

    setLoading(true);
    setError("");
    setAnswer("");

    const supabase = getSupabase();

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (seq !== submitSeqRef.current) return;

      if (authError || !user) {
        setError("You must be signed in to use the pitch assistant.");
        setLoading(false);
        return;
      }

      // Use the selected room, or auto-create a call_room if none is selected
      let targetRoomId = roomId ?? null;
      if (!targetRoomId) {
        const roomTitle =
          trimmedPrompt.length > 40
            ? `${trimmedPrompt.slice(0, 40)}…`
            : trimmedPrompt;

        const { data: newRoom, error: roomError } = await supabase
          .from("call_room")
          .insert({
            user_id: user.id,
            title: roomTitle,
          })
          .select("id")
          .single();

        if (seq !== submitSeqRef.current) return;

        if (roomError || !newRoom) {
          setError(roomError?.message || "Could not create call room.");
          setLoading(false);
          return;
        }

        targetRoomId = newRoom.id;
        router.replace(`/?room=${targetRoomId}`);
      }

      const { data: insertedRow, error: insertError } = await supabase
        .from("sales_pitches")
        .insert({
          prompt: trimmedPrompt,
          user_id: user.id,
          room_id: targetRoomId,
          status: "pending",
        })
        .select("id, user_id, room_id, prompt, status, answer, error_message")
        .single();

      if (seq !== submitSeqRef.current) return;

      if (insertError || !insertedRow) {
        setError(insertError?.message || "Could not create pitch request.");
        setLoading(false);
        return;
      }

      const pitch = insertedRow as SalesPitchRow;
      activePitchIdRef.current = pitch.id;
      setPrompt("");

      if (pitch.status === "completed" || pitch.status === "failed") {
        applyPitchUpdate(pitch, seq);
        return;
      }

      const channel = supabase
        .channel(`sales-pitch-${pitch.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "sales_pitches",
            filter: `id=eq.${pitch.id}`,
          },
          (payload) => {
            applyPitchUpdate(payload.new as SalesPitchRow, seq);
          },
        )
        .subscribe(async (status) => {
          if (seq !== submitSeqRef.current) return;

          if (status === "SUBSCRIBED") {
            const { data: latestRow } = await supabase
              .from("sales_pitches")
              .select(
                "id, user_id, room_id, prompt, status, answer, error_message",
              )
              .eq("id", pitch.id)
              .single();

            if (latestRow) {
              applyPitchUpdate(latestRow as SalesPitchRow, seq);
            }
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setError("Realtime connection interrupted. Please try again.");
            setLoading(false);
            cleanupSubscription(true);
          }
        });

      channelRef.current = channel;

      timeoutRef.current = setTimeout(() => {
        if (seq !== submitSeqRef.current) return;
        setError("Timed out waiting for the assistant response.");
        setLoading(false);
        cleanupSubscription(true);
      }, 60_000);
    } catch {
      if (seq !== submitSeqRef.current) return;
      setError("Network error. Please try again.");
      setLoading(false);
      cleanupSubscription(true);
    }
  };

  return (
    <div className="rounded-3xl border border-base-300/50 bg-base-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">
            Pitch assistant
          </h2>
          <p className="mt-0.5 text-xs text-base-content/45">
            Draft a pitch or an objection reply
          </p>
        </div>
        <button
          className="rounded-full p-1.5 text-base-content/40 hover:bg-base-200"
          type="button"
          aria-label="Expand assistant"
        >
          <ExpandLeft className="size-3.5" />
        </button>
      </div>

      {answer || error || loading ? (
        <div className="my-2 max-h-60 min-h-28 overflow-y-auto rounded-2xl bg-base-200/60 p-3 text-xs leading-relaxed whitespace-pre-wrap">
          {loading && (
            <span className="loading loading-dots loading-sm text-primary" />
          )}
          {!loading && error && <span className="text-error">{error}</span>}
          {!loading && answer && <span>{answer}</span>}
        </div>
      ) : (
        <div className="my-2 flex h-28 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_center,rgba(37,99,235,0.16),transparent_68%)]">
          <div className="relative size-14 rounded-full bg-gradient-to-tr from-primary via-blue-500 to-cyan-300 shadow-lg shadow-primary/30">
            <div className="absolute inset-1 rounded-full bg-gradient-to-br from-white/40 to-transparent" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="relative mt-3">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Product, audience, or objection…"
          disabled={loading}
          className="w-full rounded-full border border-base-300/70 bg-base-200/50 py-2.5 pr-20 pl-9 text-xs outline-none focus:border-primary/40"
        />
        <Paperclip className="absolute top-2.5 left-3 size-3.5 text-base-content/35" />
        <div className="absolute top-1 right-1.5 flex items-center gap-1">
          <button
            type="button"
            className="rounded-full p-1 text-base-content/45 hover:bg-base-100"
            title="Voice input is not enabled"
          >
            <Microphone className="size-3.5" />
          </button>
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="rounded-full bg-primary p-1 text-primary-content disabled:opacity-40"
            aria-label="Send prompt"
          >
            <CaretBigRight className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default AiAssistant;