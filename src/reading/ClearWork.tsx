"use client";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { readKey, removeKey, toast } from "@/kit";
import { useLocale } from "@/use-locale";

/** Says whether something is kept on this device, and throws it away. */
export function ClearWork() {
  useLocale();
  const [saved, setSaved] = useState<boolean | null>(null);
  useEffect(() => {
    readKey("editor").then(
      (value) => setSaved(value !== undefined),
      () => setSaved(false),
    );
  }, []);
  const clear = async () => {
    try {
      await Promise.all([removeKey("editor"), removeKey("incoming")]);
      setSaved(false);
      toast.success(t("The saved work is gone from this browser."));
    } catch {
      toast.error(t("This browser did not let go of the saved work."), { description: t("Clear the data of this site in the settings of the browser.") });
    }
  };
  return (
    <div className="row clear-work">
      <button type="button" className="btn" onClick={() => void clear()} disabled={saved !== true}>
        Clear saved work
      </button>
      <p role="status">{saved === null ? "" : saved ? "A calendar is saved in this browser." : "Nothing is saved at the moment."}</p>
    </div>
  );
}
