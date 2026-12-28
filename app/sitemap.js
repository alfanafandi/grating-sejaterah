import { products, projects } from "@/lib/catalog";
import { publicUrls, siteOrigin } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const [catalog, portfolio] = await Promise.all([products(), projects()]);
  return publicUrls(siteOrigin(), catalog, portfolio);
}
