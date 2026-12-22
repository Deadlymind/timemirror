/** Where each program keeps the export of a calendar. */
export const places = [
  { name: "Google Calendar", steps: "On a computer, open Settings, then Import and export, and choose Export. You get a ZIP file with all your calendars. Open it here as it is." },
  { name: "Outlook", steps: "In classic Outlook choose File, then Save Calendar. In Outlook on the web go to Settings, Calendar, Shared calendars, publish the calendar and open the ICS link it gives you. Anyone who has this link can read your calendar, so stop publishing it afterwards." },
  { name: "Apple Calendar", steps: "On a Mac, select the calendar in the list on the left. Then choose File, Export and Export once more." },
  { name: "Thunderbird", steps: "Click the calendar with the right mouse button and choose Export Calendar." },
] as const;
