import { z } from "zod";
const fields = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const plain = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .trim();
const cache = new Map<
  string,
  { at: number; photos: ReturnType<typeof extract> }
>();
export function extract(data: any) {
  const photos: {
    url: string;
    file: string;
    title: string;
    author: string;
    license: string;
  }[] = [];
  for (const page of Object.values(data.query?.pages || {}) as any[]) {
    const info = page.imageinfo?.[0],
      meta = info?.extmetadata;
    const author = plain(meta?.Artist?.value || ""),
      license = plain(meta?.LicenseShortName?.value || "");
    if (
      !author ||
      author.length > 120 ||
      !/^CC (BY(-SA)? [1-4]\.0|0)|^Public domain$/.test(license) ||
      !/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//.test(
        info?.thumburl,
      ) ||
      !/[.](jpe?g|webp)$/i.test(page.title)
    )
      continue;
    photos.push({
      url: info.thumburl,
      file: "https://commons.wikimedia.org/?curid=" + Number(page.pageid),
      title: page.title.slice(5).replace(/\.[^.]+$/, ""),
      author,
      license,
    });
  }
  return photos.slice(0, 4);
}
export async function nearby(data: unknown) {
  const { lat, lon } = fields.parse(data);
  const point = lat.toFixed(4) + "|" + lon.toFixed(4);
  const hit = cache.get(point);
  if (hit && Date.now() - hit.at < 3600000) return { photos: hit.photos };
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "geosearch",
    ggscoord: point,
    ggsradius: "1000",
    ggsnamespace: "6",
    ggslimit: "12",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "500",
    iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl",
  });
  const res = await fetch("https://commons.wikimedia.org/w/api.php?" + params, {
    headers: {
      "User-Agent": "VetoClub/3.0 (+https://github.com/Nakshatra05/veto-club)",
    },
    signal: AbortSignal.timeout(6000),
  });
  const photos = extract(await res.json());
  if (cache.size > 120) cache.clear();
  cache.set(point, { at: Date.now(), photos });
  return { photos };
}
