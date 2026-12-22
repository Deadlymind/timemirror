// Turns the report on the page into a PNG. The letters have to travel with the
// drawing, because a picture in the making cannot see the fonts of the page.
import { covers } from "./letters";
import { sheet } from "./size";

/** Characters the drawing uses. */
const lettersOf = (svg: SVGSVGElement) => new Set([...(svg.textContent ?? "")].map((letter) => letter.codePointAt(0) as number));

async function dataUrl(address: string): Promise<string> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`No font at ${address}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The font faces of the page that this drawing needs, with the files inside. */
async function fontsFor(svg: SVGSVGElement): Promise<{ css: string; family: string }> {
  const family = getComputedStyle(svg).fontFamily;
  const letters = lettersOf(svg);
  const faces: Promise<string>[] = [];
  for (const list of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = list.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const name = rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim();
      if (!family.includes(name)) continue;
      const range = rule.style.getPropertyValue("unicode-range");
      const source = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue("src"))?.[1];
      // The letters of the device itself need no file.
      if (!source) faces.push(Promise.resolve(rule.cssText));
      if (!source || !covers(range, letters)) continue;
      const address = new URL(source, list.href ?? location.href).href;
      faces.push(
        dataUrl(address)
          .then((data) => `@font-face{font-family:"${name}";font-weight:${rule.style.getPropertyValue("font-weight") || "100 1000"};src:url(${data}) format("woff2");${range ? `unicode-range:${range};` : ""}}`)
          // Without the file, the device's own letters step in.
          .catch(() => ""),
      );
    }
  }
  return { css: (await Promise.all(faces)).join(""), family };
}

export async function pictureOf(svg: SVGSVGElement, scale = 2): Promise<Blob> {
  const { css, family } = await fontsFor(svg);
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.style.fontFamily = family;
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = css;
  copy.prepend(style);
  const address = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = sheet.width * scale;
    canvas.height = sheet.height * scale;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
  } finally {
    URL.revokeObjectURL(address);
  }
}
