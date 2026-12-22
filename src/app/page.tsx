import { Home } from "@/home/Home";
import { product } from "./product";

/** What a search engine may say about the app. */
const facts = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: product.name,
  url: product.url,
  description: product.about,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json">{JSON.stringify(facts)}</script>
      <Home />
    </>
  );
}
