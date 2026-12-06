export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY is not configured in Vercel." });

  const query = String(req.body?.query || "").trim().slice(0, 300);
  if (!query) return res.status(400).json({ error: "Please enter a search." });

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Search the web and give a short, clear, age-appropriate summary in plain text. Do not provide adult content." }] },
          contents: [{ role: "user", parts: [{ text: query }] }],
          tools: [{ google_search: {} }]
        })
      }
    );
    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini search error:", data);
      const error = response.status === 429 ? "Search limit reached. Try again later." : "The search service could not complete your request.";
      return res.status(502).json({ error });
    }

    const candidate = data.candidates?.[0];
    const meta = candidate?.groundingMetadata || {};
    const answer = (candidate?.content?.parts || []).map(p => p.text || "").join("").trim();
    if (!answer) return res.status(502).json({ error: "The search returned no answer." });

    const seen = new Set();
    const results = (meta.groundingChunks || [])
      .map(c => ({ title: c.web?.title, url: c.web?.uri }))
      .filter(r => r.url?.startsWith("https://") && !seen.has(r.url) && seen.add(r.url));

    return res.status(200).json({ results, answer, suggestions: meta.searchEntryPoint?.renderedContent || "" });
  } catch (error) {
    console.error("Search backend error:", error);
    return res.status(500).json({ error: "Something went wrong while searching." });
  }
}
