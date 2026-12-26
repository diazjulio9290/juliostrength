import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "privacy", "terms", "disclaimer"].map((path) => ({
    url: `https://www.juliostrength.com/${path}`,
  }));
}
