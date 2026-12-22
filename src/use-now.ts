"use client";
import { useEffect, useState } from "react";
import { DAY } from "@/time/clock";

/** The minute of the day and the day it is on this device. Null until the page runs in a browser. */
export function useNow(): { day: number; minute: number } | null {
  const [now, setNow] = useState<{ day: number; minute: number } | null>(null);
  useEffect(() => {
    const look = () => {
      const date = new Date();
      const minutes = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()) / 60_000;
      setNow({ day: Math.floor(minutes / DAY), minute: minutes % DAY });
    };
    look();
    const timer = setInterval(look, 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
