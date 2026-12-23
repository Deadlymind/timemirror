import { DesignNote } from "@/design/DesignSwitch";
import { Article } from "@/reading/Article";
import { ClearWork } from "@/reading/ClearWork";
import { pageMetadata } from "../product";

export const metadata = pageMetadata("/privacy/", "Privacy", "Your calendar is read in the browser and never uploaded. What this browser keeps, and how to clear it.");

export default function Page() {
  return (
    <Article title="Privacy" lead="A calendar says a lot about a person. That is why yours is never sent anywhere.">
      <dl className="measures">
        <div>
          <dt>Files stay on your device</dt>
          <dd>Your calendar is read, measured and drawn in this tab. There is no account and no upload, and the app has no server that could receive it.</dd>
        </div>
        <div>
          <dt>What this browser remembers</dt>
          <dd>
            <p>The calendars you opened last, your settings, your language and your theme are kept in the storage of this browser, so that you can go on after closing the tab. Other websites cannot read them. Anyone who uses this browser on this device can.</p>
            <ClearWork />
            <DesignNote className="design-note" />
          </dd>
        </div>
        <div>
          <dt>What you save</dt>
          <dd>A report shows no titles of meetings unless you tick them. The names of your groups are always in it. Look at a file before you pass it on.</dd>
        </div>
        <div>
          <dt>What you send to another app</dt>
          <dd>If you hand a report to another Loadout app, it goes straight from one tab to the other.</dd>
        </div>
      </dl>
    </Article>
  );
}
