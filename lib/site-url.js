export function siteOrigin(env = process.env) {
  for (const value of [env.SITE_URL, env.NEXT_PUBLIC_SITE_URL, env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_URL]) {
    const host = value?.trim();
    if (!host) continue;
    try {
      const url = new URL(host.includes("://") ? host : "https://" + host);
      if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.origin;
    } catch {
      // Try the next configured deployment URL.
    }
  }
  return "https://grating-sejaterah.vercel.app";
}

export function publicUrls(origin, products, projects) {
  return ["/", "/katalog", "/portofolio", "/profil", "/kontak",
    ...products.map(({ id }) => "/katalog/" + id),
    ...projects.map(({ id }) => "/portofolio/" + id),
  ].map((path) => ({ url: origin + path }));
}
