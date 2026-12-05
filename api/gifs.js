export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const key = process.env.GIPHY_API_KEY;
  if (!key) return res.status(500).json({ error: "GIPHY_API_KEY is not configured in Vercel." });

  const q = String(req.query.q || "").trim().slice(0, 50);
  const params = new URLSearchParams({ api_key: key, limit: "24", rating: "g" });
  if (q) params.set("q", q);

  try {
    const response = await fetch(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}?${params}`);
    if (!response.ok) return res.status(502).json({ error: "The GIF service could not complete your request." });

    const { data = [] } = await response.json();
    const gifs = data
      .map(g => ({ title: g.title, url: g.images?.fixed_height?.url, preview: g.images?.fixed_height_small?.url }))
      .filter(g => g.url && g.preview);

    return res.status(200).json({ gifs });
  } catch (error) {
    console.error("GIF search error:", error);
    return res.status(500).json({ error: "Something went wrong while searching GIFs." });
  }
}
