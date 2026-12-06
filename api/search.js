// Free search: Wikipedia for results (no key), plus an optional Gemini summary on the free tier.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const query = String(req.body?.query || "").trim().slice(0, 300);
  if (!query) return res.status(400).json({ error: "Please enter a search." });

  let pages;
  try {
    const params = new URLSearchParams({ action: "query", list: "search", srsearch: query, srlimit: "8", format: "json" });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
      headers: { "User-Agent": "USRION/1.0 (https://github.com/annamurphy2012-byte/usrion)" }
    });
    if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
    pages = (await response.json()).query.search;
  } catch (error) {
    console.error("Search error:", error);
    return res.status(502).json({ error: "The search service could not complete your request." });
  }

  const results = pages.map(p => ({ title: p.title, url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")) }));
  const snippets = pages.map(p => p.title + ": " + p.snippet.replace(/<[^>]*>/g, "")).join("\n");
  let answer = pages.length ? "Results are from Wikipedia. Open a link to read more." : "No Wikipedia articles matched.";

  const key = process.env.GEMINI_API_KEY;
  if (key && pages.length) {
    try {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Answer briefly in plain text, age-appropriately, using only the Wikipedia snippets. Say so if they are not enough." }] },
          contents: [{ role: "user", parts: [{ text: `Search: ${query}\n\nSnippets:\n${snippets}` }] }],
          generationConfig: { maxOutputTokens: 400 }
        })
      });
      if (response.ok) {
        const data = await response.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
        if (text) answer = text;
      }
    } catch (error) {
      console.error("Summary error:", error);
    }
  }
  return res.status(200).json({ results, answer });
}
