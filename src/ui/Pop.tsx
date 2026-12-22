"use client";
// A button with a small sheet. On a phone the sheet comes up from the bottom.
import { type ReactNode, useId, useRef } from "react";
import "./ui.css";

/** For the buttons inside a sheet that have done their work. */
export const closePop = (): void => document.querySelector<HTMLElement>(".pop:popover-open")?.hidePopover();

type PopProps = {
  label: ReactNode;
  title: string;
  className?: string;
  sheet?: string;
  disabled?: boolean;
  /** What has to be done before the button works. */
  why?: string;
  /** Tells when the sheet opens and closes. */
  onOpen?: (open: boolean) => void;
  children: ReactNode;
};

export function Pop({ label, title, className = "btn", sheet = "", disabled, why, onOpen, children }: PopProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const place = () => {
    const at = button.current?.getBoundingClientRect();
    const pane = box.current;
    if (!at || !pane) return;
    const { offsetWidth: width, offsetHeight: height } = pane;
    const rtl = document.documentElement.dir === "rtl";
    const left = rtl ? at.right - width : at.left;
    pane.style.setProperty("--x", `${Math.max(8, Math.min(left, document.documentElement.clientWidth - width - 8))}px`);
    pane.style.setProperty("--y", `${Math.max(8, Math.min(at.bottom + 8, window.innerHeight - height - 8))}px`);
  };
  return (
    <>
      <button ref={button} type="button" className={className} popoverTarget={id} aria-haspopup="dialog" disabled={disabled} title={disabled ? why : undefined}>
        {label}
      </button>
      <div
        ref={box}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={title}
        className={`pop ${sheet}`}
        onToggle={(event) => {
          const open = event.newState === "open";
          if (open) place();
          onOpen?.(open);
        }}
      >
        {children}
      </div>
    </>
  );
}
