export const product = {
  name: "TimeMirror",
  id: "timemirror",
  headline: "See how much time meetings take",
  about: "Open your calendar file and see what meetings take, what they leave in one piece, and how many hours a year come back without them. Nothing is uploaded.",
  url: "https://timemirror.deadlymind.com",
  source: "https://github.com/Deadlymind/timemirror",
} as const;

/** The search and share texts of a page. */
export function pageMetadata(path: string, title: string, description: string = product.about) {
  return {
    title: `${title} | ${product.name}`,
    description,
    alternates: { canonical: path },
    openGraph: { title: `${title} | ${product.name}`, description, url: path, siteName: product.name, type: "website" as const, images: [{ url: "/social/en.png", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image" as const, images: ["/social/en.png"] },
  };
}
