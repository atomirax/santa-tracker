// Approximate visitor location from Cloudflare's edge. Nothing is stored.
export function onRequestGet({ request }) {
  const { city, country, latitude, longitude, timezone, region } = request.cf ?? {};
  return Response.json(
    { city, country, region, lat: Number(latitude) || null, lng: Number(longitude) || null, tz: timezone, now: Date.now() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
