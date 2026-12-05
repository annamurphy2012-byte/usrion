export default async (request) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Use POST.' }, { status: 405 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'GEMINI_API_KEY is not configured for the deployed Netlify Function.' }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const message = String(body.message || '').slice(0, 12000);
  const notes = String(body.notes || '').slice(0, 18000);
  if (!message.trim()) {
    return Response.json({ error: 'Message is required.' }, { status: 400 });
  }

  const prompt = `You are usrionGPT, a helpful, age-appropriate study and general-purpose assistant inside the USRION web hub. Be clear, useful, and honest. If class notes are supplied, use them only when relevant.

User message:
${message}

Class notes (may be empty):
${notes}`;

  try {
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent', {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 900, temperature: 0.7 }
      })
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      const providerMessage = data?.error?.message || 'Gemini API request failed.';
      const status = upstream.status === 429 ? 429 : 502;
      return Response.json({ error: providerMessage }, { status });
    }

    const reply = (data.candidates?.[0]?.content?.parts || [])
      .map(part => part.text || '')
      .join('\n')
      .trim();

    if (!reply) {
      return Response.json({ error: 'Gemini returned no text. Try asking again.' }, { status: 502 });
    }
    return Response.json({ reply });
  } catch {
    return Response.json({ error: 'Could not contact the Gemini API.' }, { status: 502 });
  }
};
