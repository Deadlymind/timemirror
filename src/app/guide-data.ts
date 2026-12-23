export const guide = {
  kind: "Time planning",
  input: "ICS",
  output: "CSV",
  steps: [
    "Export a calendar as an iCalendar file, then open it in the editor.",
    "Set your working hours and try shortening each meeting.",
    "Compare the time recovered and download the daily totals.",
  ],
  question: "What does the calendar measure?",
  answer:
    "It shows how much time your events take up. When events overlap, the time they share counts only once.",
} as const;
