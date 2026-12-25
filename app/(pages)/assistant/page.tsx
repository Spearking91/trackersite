// "use client";

// import { createClient } from "@/utils/supabase/client";
// import {
//   CaretBigRight,
//   ExpandLeft,
//   Microphone,
//   Paperclip,
// } from "@boxicons/react";
// import type { RealtimeChannel } from "@supabase/supabase-js";
// import { useRouter, useSearchParams } from "next/navigation";
// import React, {
//   Suspense,
//   useCallback,
//   useEffect,
//   useRef,
//   useState,
// } from "react";

// interface SalesPitchRow {
//   id: string;
//   user_id: string;
//   room_id: string | null;
//   prompt: string;
//   status: "pending" | "processing" | "completed" | "failed";
//   answer: string | null;
//   error_message: string | null;
//   created_at?: string;
// }

// interface CallRoomRow {
//   id: string;
//   title: string;
// }

// const AssistantChatContent = () => {
//   const router = useRouter();
//   const searchParams = useSearchParams();
//   const roomId = searchParams.get("room");

//   const [roomTitle, setRoomTitle] = useState("Pitch assistant");
//   const [turns, setTurns] = useState<SalesPitchRow[]>([]);
//   const [historyLoading, setHistoryLoading] = useState(false);
//   const [prompt, setPrompt] = useState("");
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");
//   const [expanded, setExpanded] = useState(false);

//   const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
//   const channelRef = useRef<RealtimeChannel | null>(null);
//   const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
//   const activePitchIdRef = useRef<string | null>(null);
//   const loadSeqRef = useRef(0);
//   const transcriptEndRef = useRef<HTMLDivElement | null>(null);

//   const getSupabase = useCallback(() => {
//     if (!supabaseRef.current) {
//       supabaseRef.current = createClient();
//     }
//     return supabaseRef.current;
//   }, []);

//   const cleanupSubscription = useCallback((clearActiveId = true) => {
//     if (timeoutRef.current) {
//       clearTimeout(timeoutRef.current);
//       timeoutRef.current = null;
//     }
//     if (channelRef.current) {
//       const supabase = supabaseRef.current;
//       if (supabase) {
//         void supabase.removeChannel(channelRef.current);
//       } else {
//         void channelRef.current.unsubscribe();
//       }
//       channelRef.current = null;
//     }
//     if (clearActiveId) {
//       activePitchIdRef.current = null;
//     }
//   }, []);

//   useEffect(() => {
//     return () => {
//       cleanupSubscription(true);
//     };
//   }, [cleanupSubscription]);

//   useEffect(() => {
//     transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
//   }, [turns, loading]);

//   const upsertTurn = useCallback((row: SalesPitchRow) => {
//     setTurns((prev) => {
//       const idx = prev.findIndex((item) => item.id === row.id);
//       if (idx === -1) return [...prev, row];
//       const next = [...prev];
//       next[idx] = { ...next[idx], ...row };
//       return next;
//     });
//   }, []);

//   const attachRoomRealtime = useCallback(
//     (targetRoomId: string, pitchId: string, seq: number) => {
//       cleanupSubscription(false);
//       activePitchIdRef.current = pitchId;

//       const supabase = getSupabase();
//       const channel = supabase
//         .channel(`room-chat-${targetRoomId}-${pitchId}`)
//         .on(
//           "postgres_changes",
//           {
//             event: "*",
//             schema: "public",
//             table: "sales_pitches",
//             filter: `room_id=eq.${targetRoomId}`,
//           },
//           (payload) => {
//             if (seq !== loadSeqRef.current) return;
//             const row = payload.new as SalesPitchRow;
//             if (!row?.id) return;

//             upsertTurn(row);

//             if (row.id === activePitchIdRef.current) {
//               if (row.status === "completed") {
//                 setError("");
//                 setLoading(false);
//                 cleanupSubscription(true);
//               } else if (row.status === "failed" || row.error_message) {
//                 setError(row.error_message || "Failed to generate pitch.");
//                 setLoading(false);
//                 cleanupSubscription(true);
//               }
//             }
//           },
//         )
//         .subscribe(async (status) => {
//           if (seq !== loadSeqRef.current) return;

//           if (status === "SUBSCRIBED") {
//             const { data: latestRow } = await supabase
//               .from("sales_pitches")
//               .select(
//                 "id, user_id, room_id, prompt, status, answer, error_message, created_at",
//               )
//               .eq("id", pitchId)
//               .maybeSingle();

//             if (seq !== loadSeqRef.current || !latestRow) return;
//             const row = latestRow as SalesPitchRow;
//             upsertTurn(row);

//             if (row.status === "completed") {
//               setError("");
//               setLoading(false);
//               cleanupSubscription(true);
//             } else if (row.status === "failed" || row.error_message) {
//               setError(row.error_message || "Failed to generate pitch.");
//               setLoading(false);
//               cleanupSubscription(true);
//             }
//           } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
//             setError("Realtime connection interrupted. Please try again.");
//             setLoading(false);
//             cleanupSubscription(true);
//           }
//         });

//       channelRef.current = channel;

//       timeoutRef.current = setTimeout(() => {
//         if (seq !== loadSeqRef.current) return;
//         setError("Timed out waiting for the assistant response.");
//         setLoading(false);
//         cleanupSubscription(true);
//       }, 60_000);
//     },
//     [cleanupSubscription, getSupabase, upsertTurn],
//   );

//   // Load call_room metadata and full conversation history when room changes
//   useEffect(() => {
//     const seq = ++loadSeqRef.current;
//     cleanupSubscription(true);
//     setTurns([]);
//     setError("");
//     setLoading(false);

//     if (!roomId) {
//       setRoomTitle("Pitch assistant");
//       return;
//     }

//     const supabase = getSupabase();
//     setHistoryLoading(true);

//     void (async () => {
//       try {
//         const [{ data: room }, { data: rows, error: historyError }] =
//           await Promise.all([
//             supabase
//               .from("call_room")
//               .select("id, title")
//               .eq("id", roomId)
//               .maybeSingle(),
//             supabase
//               .from("sales_pitches")
//               .select(
//                 "id, user_id, room_id, prompt, status, answer, error_message, created_at",
//               )
//               .eq("room_id", roomId)
//               .order("created_at", { ascending: true }),
//           ]);

//         if (seq !== loadSeqRef.current) return;

//         if (room) {
//           setRoomTitle((room as CallRoomRow).title || "Pitch assistant");
//         } else {
//           setRoomTitle("Pitch assistant");
//         }

//         if (historyError) {
//           setError(historyError.message);
//           return;
//         }

//         const loadedTurns = (rows ?? []) as SalesPitchRow[];
//         setTurns(loadedTurns);

//         const inFlight = [...loadedTurns]
//           .reverse()
//           .find(
//             (item) => item.status === "pending" || item.status === "processing",
//           );

//         if (inFlight) {
//           setLoading(true);
//           attachRoomRealtime(roomId, inFlight.id, seq);
//         }
//       } finally {
//         if (seq === loadSeqRef.current) {
//           setHistoryLoading(false);
//         }
//       }
//     })();
//   }, [roomId, attachRoomRealtime, cleanupSubscription, getSupabase]);

//   const handleSubmit = async (e?: React.FormEvent) => {
//     if (e) e.preventDefault();
//     const trimmedPrompt = prompt.trim();
//     if (!trimmedPrompt || loading) return;

//     const seq = loadSeqRef.current;
//     cleanupSubscription(true);

//     setLoading(true);
//     setError("");

//     const supabase = getSupabase();

//     try {
//       const {
//         data: { user },
//         error: authError,
//       } = await supabase.auth.getUser();

//       if (seq !== loadSeqRef.current) return;

//       if (authError || !user) {
//         setError("You must be signed in to use the pitch assistant.");
//         setLoading(false);
//         return;
//       }

//       let targetRoomId = roomId;
//       let nextSeq = seq;

//       if (!targetRoomId) {
//         const roomTitleText =
//           trimmedPrompt.length > 40
//             ? `${trimmedPrompt.slice(0, 40)}…`
//             : trimmedPrompt;

//         const { data: newRoom, error: roomError } = await supabase
//           .from("call_room")
//           .insert({
//             user_id: user.id,
//             title: roomTitleText,
//           })
//           .select("id, title")
//           .single();

//         if (roomError || !newRoom) {
//           setError(roomError?.message || "Could not create call room.");
//           setLoading(false);
//           return;
//         }

//         targetRoomId = newRoom.id;
//         setRoomTitle(newRoom.title);
//         nextSeq = ++loadSeqRef.current;
//         router.replace(`/assistant?room=${targetRoomId}`);
//       }

//       const { data: insertedRow, error: insertError } = await supabase
//         .from("sales_pitches")
//         .insert({
//           prompt: trimmedPrompt,
//           user_id: user.id,
//           room_id: targetRoomId,
//           status: "pending",
//         })
//         .select(
//           "id, user_id, room_id, prompt, status, answer, error_message, created_at",
//         )
//         .single();

//       if (nextSeq !== loadSeqRef.current) return;

//       if (insertError || !insertedRow) {
//         setError(insertError?.message || "Could not create pitch request.");
//         setLoading(false);
//         return;
//       }

//       const pitch = insertedRow as SalesPitchRow;
//       upsertTurn(pitch);
//       setPrompt("");

//       if (pitch.status === "completed") {
//         setLoading(false);
//         return;
//       }

//       if (pitch.status === "failed" || pitch.error_message) {
//         setError(pitch.error_message || "Failed to generate pitch.");
//         setLoading(false);
//         return;
//       }

//       attachRoomRealtime(targetRoomId, pitch.id, nextSeq);
//     } catch {
//       if (seq !== loadSeqRef.current) return;
//       setError("Network error. Please try again.");
//       setLoading(false);
//       cleanupSubscription(true);
//     }
//   };
//   useEffect(() => {
//     if (!roomId) return;
//     const supabase = getSupabase();
//     const channel = supabase
//       .channel(`call-room-title-${roomId}`)
//       .on(
//         "postgres_changes",
//         {
//           event: "UPDATE",
//           schema: "public",
//           table: "call_room",
//           filter: `id=eq.${roomId}`,
//         },
//         (payload) => {
//           const updated = payload.new as CallRoomRow;
//           if (updated?.title) setRoomTitle(updated.title);
//         },
//       )
//       .subscribe();

//     return () => {
//       void supabase.removeChannel(channel);
//     };
//   }, [roomId, getSupabase]);

//   return (
//     <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
//       <div
//         className={`flex flex-col rounded-3xl border border-base-300/50 bg-base-100 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6 ${
//           expanded ? "min-h-[82vh]" : "min-h-[70vh]"
//         }`}
//       >
//         <div className="mb-4 flex items-center justify-between border-b border-base-200/80 pb-3">
//           <div className="min-w-0">
//             <h1 className="truncate text-base font-semibold tracking-tight">
//               {roomTitle}
//             </h1>
//             <p className="mt-0.5 text-xs text-base-content/45">
//               {roomId
//                 ? "Conversation history stays scoped to this call room"
//                 : "Draft a pitch or an objection reply to start a new call room"}
//             </p>
//           </div>
//           <button
//             className="rounded-full p-1.5 text-base-content/40 hover:bg-base-200"
//             type="button"
//             onClick={() => setExpanded((prev) => !prev)}
//             aria-label={expanded ? "Collapse assistant" : "Expand assistant"}
//           >
//             <ExpandLeft className="size-4" />
//           </button>
//         </div>

//         <div
//           className={`my-2 flex-1 space-y-4 overflow-y-auto rounded-2xl bg-base-200/50 p-4 ${
//             expanded ? "max-h-[62vh]" : "max-h-[52vh]"
//           }`}
//         >
//           {historyLoading ? (
//             <div className="flex h-full min-h-40 items-center justify-center">
//               <span className="loading loading-dots loading-md text-primary" />
//             </div>
//           ) : turns.length === 0 && !loading ? (
//             <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 text-center">
//               <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_center,rgba(37,99,235,0.16),transparent_68%)]">
//                 <div className="relative size-14 rounded-full bg-gradient-to-tr from-primary via-blue-500 to-cyan-300 shadow-lg shadow-primary/30">
//                   <div className="absolute inset-1 rounded-full bg-gradient-to-br from-white/40 to-transparent" />
//                 </div>
//               </div>
//               <p className="text-xs text-base-content/50">
//                 No messages in this room yet. Send a product, ICP, or objection.
//               </p>
//             </div>
//           ) : (
//             turns.map((turn) => (
//               <div key={turn.id} className="space-y-2">
//                 <div className="flex justify-end">
//                   <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap text-primary-content">
//                     {turn.prompt}
//                   </div>
//                 </div>

//                 <div className="flex justify-start">
//                   <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-base-300/60 bg-base-100 px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap">
//                     {turn.status === "pending" ||
//                     turn.status === "processing" ? (
//                       <span className="loading loading-dots loading-sm text-primary" />
//                     ) : turn.status === "failed" ? (
//                       <span className="text-error">
//                         {turn.error_message || "Failed to generate pitch."}
//                       </span>
//                     ) : (
//                       <span>{turn.answer ?? ""}</span>
//                     )}
//                   </div>
//                 </div>
//               </div>
//             ))
//           )}
//           <div ref={transcriptEndRef} />
//         </div>

//         {error && (
//           <p className="mt-2 px-1 text-xs text-error" role="alert">
//             {error}
//           </p>
//         )}

//         <form onSubmit={handleSubmit} className="relative mt-3">
//           <input
//             type="text"
//             value={prompt}
//             onChange={(e) => setPrompt(e.target.value)}
//             placeholder="Product, audience, or objection…"
//             disabled={loading}
//             className="w-full rounded-full border border-base-300/70 bg-base-200/50 py-2.5 pr-20 pl-9 text-xs outline-none focus:border-primary/40"
//           />
//           <Paperclip className="absolute top-2.5 left-3 size-3.5 text-base-content/35" />
//           <div className="absolute top-1 right-1.5 flex items-center gap-1">
//             <button
//               type="button"
//               className="rounded-full p-1 text-base-content/45 hover:bg-base-100"
//               title="Voice input is not enabled"
//             >
//               <Microphone className="size-3.5" />
//             </button>
//             <button
//               type="submit"
//               disabled={loading || !prompt.trim()}
//               className="rounded-full bg-primary p-1 text-primary-content disabled:opacity-40"
//               aria-label="Send prompt"
//             >
//               <CaretBigRight className="size-4" />
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// };

// export default function AssistantPage() {
//   return (
//     <Suspense
//       fallback={
//         <div className="flex min-h-[60vh] items-center justify-center">
//           <span className="loading loading-dots loading-md text-primary" />
//         </div>
//       }
//     >
//       <AssistantChatContent />
//     </Suspense>
//   );
// }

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
import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

interface SalesPitchRow {
  id: string;
  user_id: string;
  room_id: string | null;
  prompt: string;
  status: "pending" | "processing" | "completed" | "failed";
  answer: string | null;
  error_message: string | null;
  created_at?: string;
}

interface CallRoomRow {
  id: string;
  title: string;
}

const AssistantChatContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomId = searchParams.get("room");

  const [roomTitle, setRoomTitle] = useState("Pitch assistant");
  const [turns, setTurns] = useState<SalesPitchRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePitchIdRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, loading]);

  const upsertTurn = useCallback((row: SalesPitchRow) => {
    setTurns((prev) => {
      const idx = prev.findIndex((item) => item.id === row.id);
      if (idx === -1) return [...prev, row];
      const next = [...prev];
      next[idx] = { ...next[idx], ...row };
      return next;
    });
  }, []);

  const attachRoomRealtime = useCallback(
    (targetRoomId: string, pitchId: string, seq: number) => {
      cleanupSubscription(false);
      activePitchIdRef.current = pitchId;

      const supabase = getSupabase();
      const channel = supabase
        .channel(`room-chat-${targetRoomId}-${pitchId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "sales_pitches",
            filter: `room_id=eq.${targetRoomId}`,
          },
          (payload) => {
            if (seq !== loadSeqRef.current) return;
            const row = payload.new as SalesPitchRow;
            if (!row?.id) return;

            upsertTurn(row);

            if (row.id === activePitchIdRef.current) {
              if (row.status === "completed") {
                setError("");
                setLoading(false);
                cleanupSubscription(true);
              } else if (row.status === "failed" || row.error_message) {
                setError(row.error_message || "Failed to generate pitch.");
                setLoading(false);
                cleanupSubscription(true);
              }
            }
          },
        )
        .subscribe(async (status) => {
          if (seq !== loadSeqRef.current) return;

          if (status === "SUBSCRIBED") {
            const { data: latestRow } = await supabase
              .from("sales_pitches")
              .select(
                "id, user_id, room_id, prompt, status, answer, error_message, created_at",
              )
              .eq("id", pitchId)
              .maybeSingle();

            if (seq !== loadSeqRef.current || !latestRow) return;
            const row = latestRow as SalesPitchRow;
            upsertTurn(row);

            if (row.status === "completed") {
              setError("");
              setLoading(false);
              cleanupSubscription(true);
            } else if (row.status === "failed" || row.error_message) {
              setError(row.error_message || "Failed to generate pitch.");
              setLoading(false);
              cleanupSubscription(true);
            }
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setError("Realtime connection interrupted. Please try again.");
            setLoading(false);
            cleanupSubscription(true);
          }
        });

      channelRef.current = channel;

      timeoutRef.current = setTimeout(() => {
        if (seq !== loadSeqRef.current) return;
        setError("Timed out waiting for the assistant response.");
        setLoading(false);
        cleanupSubscription(true);
      }, 60_000);
    },
    [cleanupSubscription, getSupabase, upsertTurn],
  );

  // Load call_room metadata and full conversation history when room changes
  useEffect(() => {
    const seq = ++loadSeqRef.current;
    cleanupSubscription(true);
    setTurns([]);
    setError("");
    setLoading(false);

    if (!roomId) {
      setRoomTitle("Pitch assistant");
      return;
    }

    const supabase = getSupabase();
    setHistoryLoading(true);

    void (async () => {
      try {
        const [{ data: room }, { data: rows, error: historyError }] =
          await Promise.all([
            supabase
              .from("call_room")
              .select("id, title")
              .eq("id", roomId)
              .maybeSingle(),
            supabase
              .from("sales_pitches")
              .select(
                "id, user_id, room_id, prompt, status, answer, error_message, created_at",
              )
              .eq("room_id", roomId)
              .order("created_at", { ascending: true }),
          ]);

        if (seq !== loadSeqRef.current) return;

        if (room) {
          setRoomTitle((room as CallRoomRow).title || "Pitch assistant");
        } else {
          setRoomTitle("Pitch assistant");
        }

        if (historyError) {
          setError(historyError.message);
          return;
        }

        const loadedTurns = (rows ?? []) as SalesPitchRow[];
        setTurns(loadedTurns);

        const inFlight = [...loadedTurns]
          .reverse()
          .find(
            (item) => item.status === "pending" || item.status === "processing",
          );

        if (inFlight) {
          setLoading(true);
          attachRoomRealtime(roomId, inFlight.id, seq);
        }
      } finally {
        if (seq === loadSeqRef.current) {
          setHistoryLoading(false);
        }
      }
    })();
  }, [roomId, attachRoomRealtime, cleanupSubscription, getSupabase]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || loading) return;

    const seq = loadSeqRef.current;
    cleanupSubscription(true);

    setLoading(true);
    setError("");

    const supabase = getSupabase();

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (seq !== loadSeqRef.current) return;

      if (authError || !user) {
        setError("You must be signed in to use the pitch assistant.");
        setLoading(false);
        return;
      }

      let targetRoomId = roomId;
      let nextSeq = seq;

      if (!targetRoomId) {
        const roomTitleText =
          trimmedPrompt.length > 40
            ? `${trimmedPrompt.slice(0, 40)}…`
            : trimmedPrompt;

        const { data: newRoom, error: roomError } = await supabase
          .from("call_room")
          .insert({
            user_id: user.id,
            title: roomTitleText,
          })
          .select("id, title")
          .single();

        if (roomError || !newRoom) {
          setError(roomError?.message || "Could not create call room.");
          setLoading(false);
          return;
        }

        targetRoomId = newRoom.id;
        setRoomTitle(newRoom.title);
        nextSeq = ++loadSeqRef.current;
        router.replace(`/assistant?room=${targetRoomId}`);
      }

      if (!targetRoomId) {
        setError("Could not determine the call room.");
        setLoading(false);
        return;
      }

      const { data: insertedRow, error: insertError } = await supabase
        .from("sales_pitches")
        .insert({
          prompt: trimmedPrompt,
          user_id: user.id,
          room_id: targetRoomId,
          status: "pending",
        })
        .select(
          "id, user_id, room_id, prompt, status, answer, error_message, created_at",
        )
        .single();

      if (nextSeq !== loadSeqRef.current) return;

      if (insertError || !insertedRow) {
        setError(insertError?.message || "Could not create pitch request.");
        setLoading(false);
        return;
      }

      const pitch = insertedRow as SalesPitchRow;
      upsertTurn(pitch);
      setPrompt("");

      if (pitch.status === "completed") {
        setLoading(false);
        return;
      }

      if (pitch.status === "failed" || pitch.error_message) {
        setError(pitch.error_message || "Failed to generate pitch.");
        setLoading(false);
        return;
      }

      attachRoomRealtime(targetRoomId, pitch.id, nextSeq);
    } catch {
      if (seq !== loadSeqRef.current) return;
      setError("Network error. Please try again.");
      setLoading(false);
      cleanupSubscription(true);
    }
  };

  useEffect(() => {
    if (!roomId) return;
    const supabase = getSupabase();
    const channel = supabase
      .channel(`call-room-title-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "call_room",
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const updated = payload.new as CallRoomRow;
          if (updated?.title) setRoomTitle(updated.title);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId, getSupabase]);

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-zinc-100">
      {/* Ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[480px] w-[680px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-violet-700/10 blur-[100px]" />
      </div>

      <div
        className={`relative mx-auto flex w-full max-w-3xl flex-col px-4 py-6 sm:px-6 ${
          expanded ? "min-h-[92vh]" : "min-h-[80vh]"
        }`}
      >
        {/* Header */}
        <header className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
              <h1 className="truncate text-lg font-medium tracking-tight text-zinc-50">
                {roomTitle}
              </h1>
            </div>
            <p className="text-sm text-zinc-500">
              {roomId
                ? "Conversation scoped to this call room"
                : "Describe a product, ICP, or objection to start"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/60 text-zinc-400 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-200"
            aria-label={expanded ? "Collapse assistant" : "Expand assistant"}
          >
            <ExpandLeft className="size-4" />
          </button>
        </header>

        {/* Chat surface */}
        <div
          className={`relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40 backdrop-blur-xl ${
            expanded ? "min-h-[68vh]" : "min-h-[58vh]"
          }`}
        >
          <div
            className={`flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-6 ${
              expanded ? "max-h-[64vh]" : "max-h-[54vh]"
            }`}
          >
            {historyLoading ? (
              <div className="flex h-full min-h-48 items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <span className="loading loading-dots loading-md text-indigo-400" />
                  <span>Loading conversation…</span>
                </div>
              </div>
            ) : turns.length === 0 && !loading ? (
              <div className="flex h-full min-h-56 flex-col items-center justify-center gap-5 text-center">
                <div className="relative">
                  <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-2xl" />
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/20 to-violet-600/10">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-indigo-400 to-violet-400 opacity-90" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-zinc-300">
                    Ready when you are
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
                    Send a product description, ideal customer profile, or an
                    objection to generate a sharp pitch.
                  </p>
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div key={turn.id} className="space-y-4">
                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-3 text-sm leading-relaxed text-white shadow-lg shadow-indigo-950/40">
                      <p className="whitespace-pre-wrap">{turn.prompt}</p>
                    </div>
                  </div>

                  {/* Assistant message */}
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-sm leading-relaxed text-zinc-200 shadow-sm">
                      {turn.status === "pending" ||
                      turn.status === "processing" ? (
                        <div className="flex items-center gap-2 text-zinc-400">
                          <span className="loading loading-dots loading-sm text-indigo-400" />
                          <span className="text-xs">Crafting response…</span>
                        </div>
                      ) : turn.status === "failed" ? (
                        <span className="text-rose-400">
                          {turn.error_message || "Failed to generate pitch."}
                        </span>
                      ) : (
                        <p className="whitespace-pre-wrap">
                          {turn.answer ?? ""}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Error */}
          {error && (
            <div className="border-t border-zinc-800/80 px-4 py-3 sm:px-6">
              <p className="text-sm text-rose-400" role="alert">
                {error}
              </p>
            </div>
          )}

          {/* Input */}
          <div className="border-t border-zinc-800/80 p-3 sm:p-4">
            <form onSubmit={handleSubmit} className="relative">
              <div className="flex items-center gap-2 rounded-2xl border border-zinc-700/80 bg-zinc-950/70 px-3 py-2 shadow-inner transition focus-within:border-indigo-500/50 focus-within:ring-1 focus-within:ring-indigo-500/30">
                <button
                  type="button"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-300"
                  title="Attach file"
                >
                  <Paperclip className="size-4" />
                </button>

                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Product, audience, or objection…"
                  disabled={loading}
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none disabled:opacity-50"
                />

                <button
                  type="button"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-300"
                  title="Voice input is not enabled"
                >
                  <Microphone className="size-4" />
                </button>

                <button
                  type="submit"
                  disabled={loading || !prompt.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-900/40 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send prompt"
                >
                  <CaretBigRight className="size-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0f]">
          <span className="loading loading-dots loading-md text-indigo-400" />
        </div>
      }
    >
      <AssistantChatContent />
    </Suspense>
  );
}
