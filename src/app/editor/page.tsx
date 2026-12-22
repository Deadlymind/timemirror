import { Editor } from "@/editor/Editor";
import { pageMetadata } from "../product";

export const metadata = pageMetadata("/editor/", "Editor");
export default function Page() {
  return <Editor />;
}
