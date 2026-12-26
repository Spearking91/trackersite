import { PhoneBook, PhoneIncoming, PhoneOutgoing, Star } from "@boxicons/react";

export const kpis = [
  {
    title: "Total Calls",
    value: "0",
    Icon: PhoneBook,
    color: "primary" as const,
    change: "+8.2%",
    hint: "vs last 30 days",
  },
  {
    title: "Successes",
    value: "0",
    Icon: PhoneIncoming,
    color: "success" as const,
    change: "+12.1%",
    hint: "closed on the call",
  },
  {
    title: "Call Backs",
    value: "0",
    Icon: PhoneOutgoing,
    color: "warning" as const,
    change: "−3.4%",
    hint: "still in the queue",
    positive: false,
  },
  {
    title: "Close rate",
    value: "0",
    Icon: Star,
    color: "info" as const,
    change: "+2.6 pts",
    hint: "successes / calls",
  },
  {
    title: "APE count",
    value: "0",
    Icon: Star,
    color: "info" as const,
    change: "+2.6 pts",
    hint: "successes / calls",
  },
];
