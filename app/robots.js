import { siteOrigin } from "@/lib/site-url";

export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/checkout", "/keranjang"] },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
