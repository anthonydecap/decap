import { absoluteUrl } from "@/lib/site-url";

/**
 * Structured data for search engines: Decap Herentals as a local business (name, address, phone).
 * Rendered on the home page. Facts from content/FACTS.md.
 */
export function OrganizationJsonLd({ urlLang, description }: { urlLang: string; description?: string | null }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": absoluteUrl("/#organization"),
    name: "Decap Herentals",
    legalName: "DECAP TONY BV",
    url: absoluteUrl(`/${urlLang}`),
    logo: absoluteUrl("/decap-logo-square.png"),
    image: absoluteUrl("/og-default.jpg"),
    description: description || undefined,
    telephone: "+32 14 22 44 94",
    email: "info@decap.be",
    vatID: "BE 0450.352.984",
    foundingDate: "1933",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Langepad 51C",
      postalCode: "2200",
      addressLocality: "Herentals",
      addressCountry: "BE",
    },
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
