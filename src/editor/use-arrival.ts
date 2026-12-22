"use client";
// Takes over what the home page hands on: a week with some meetings taken
// out, or the files a visitor chose there.
import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { readKey, removeKey, toast } from "@/kit";
import type { Period } from "@/time/clock";
import { type Desk, isSample, readAddress, sampleDesk, samplePeriod, withOut } from "./desk";

export type Arrival = {
  /** The stored draft is back on the desk, or there was none. */
  ready: boolean;
  desk: Desk;
  /** Changes the desk, with a step to undo. */
  set: (change: (desk: Desk) => Desk) => void;
  /** Puts another desk in its place. */
  reset: (desk: Desk) => void;
  setPeriod: (period: Period) => void;
  onFiles: (files: readonly File[]) => Promise<void>;
};

export function useArrival({ ready, desk, set, reset, setPeriod, onFiles }: Arrival) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const address = readAddress(location.hash);
    if (address) {
      history.replaceState(history.state, "", location.pathname + location.search);
      const { day = samplePeriod.day, out } = address;
      const go = () => setPeriod({ kind: "week", day });
      if (isSample(desk)) {
        set((now) => withOut(now, out));
        go();
      } else {
        // The calendar of the visitor is worth more than the example.
        toast(t("Your own calendar is still here."), {
          description: t("The link was for the sample calendar."),
          action: {
            label: t("Open the sample"),
            onClick: () => {
              reset(withOut(sampleDesk(), out));
              go();
            },
          },
        });
      }
    }
    readKey<File[]>("incoming")
      .then(async (files) => {
        if (!files?.length) return;
        await removeKey("incoming");
        await onFiles(files);
      })
      .catch(() => undefined);
  }, [ready, desk, set, reset, setPeriod, onFiles]);
}
