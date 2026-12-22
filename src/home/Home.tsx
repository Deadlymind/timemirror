"use client";
import { useState } from "react";
import { t } from "@/i18n";
import { useIntake, writeKey } from "@/kit";
import { calendarFiles } from "@/time/reader";
import { useLocale } from "@/use-locale";
import { Dearest } from "./Dearest";
import { Hero } from "./Hero";
import { Longer } from "./Longer";
import { Where } from "./Where";
import { Year } from "./Year";
import "./home.css";

const nothing: ReadonlySet<string> = new Set();

/** The page goes through a day: from the pale morning to the night of the footer. */
export function Home() {
  useLocale();
  const [out, setOut] = useState(nothing);
  const fold = (key: string, gone: boolean) =>
    setOut((before) => {
      const next = new Set(before);
      if (gone) next.add(key);
      else next.delete(key);
      return next;
    });
  const intake = useIntake({
    accept: calendarFiles,
    multiple: true,
    dropText: t("Drop to open the calendar"),
    // The editor reads them. It finds them in the storage of this browser and takes them out again.
    onFiles: (files) => void writeKey("incoming", files).finally(() => location.assign("/editor/")),
  });
  return (
    <>
      {intake.field}
      <Hero out={out} onFold={fold} onReset={() => setOut(nothing)} onOpen={intake.pick} />
      <Year out={out} />
      <Longer />
      <Dearest />
      <Where onOpen={intake.pick} />
    </>
  );
}
