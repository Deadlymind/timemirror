"use client";
// Takes over what the home page hands on: a week with some meetings taken
// out, or the files a visitor chose there.
import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { readKey, removeKey, toast } from "@/kit";
import type { Period } from "@/time/clock";
import { type Desk, isSample, readAddress, samplePeriod, withOut } from "./desk";
import type { Edit } from "./scene";

type Arrival = {
  /** The stored draft is back on the desk, or there was none. */
  ready: boolean;
  desk: Desk;
  set: Edit;
  setPeriod: (period: Period) => void;
  onSample: (out: readonly string[], day?: number) => void;
  onFiles: (files: readonly File[]) => Promise<void>;
};

export function useArrival({ ready, desk, set, setPeriod, onSample, onFiles }: Arrival) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    const address = readAddress(location.hash);
    if (address) {
      history.replaceState(history.state, "", location.pathname + location.search);
      const { day = samplePeriod.day, out } = address;
      if (isSample(desk)) {
        set((now) => withOut(now, out));
        setPeriod({ kind: "week", day });
      } else {
        // The calendar of the visitor is worth more than the example.
        toast(t("Your own calendar is still here."), { description: t("The link was for the sample calendar."), action: { label: t("Open the sample"), onClick: () => onSample(out, day) } });
      }
    }
    readKey<File[]>("incoming")
      .then(async (files) => {
        if (!files?.length) return;
        await removeKey("incoming");
        await onFiles(files);
      })
      .catch(() => undefined);
  }, [ready, desk, set, setPeriod, onSample, onFiles]);
}
