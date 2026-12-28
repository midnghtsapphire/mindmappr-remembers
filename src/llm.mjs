// Optional model writer. Used only when LLM_BASE_URL and LLM_MODEL are set
// (for example a local OpenAI-compatible server). Without them the app uses
// its built-in extractive writer, so the demo runs with no API key.

export function llmFromEnv(env = process.env) {
  const base = env.LLM_BASE_URL;
  const model = env.LLM_MODEL;
  if (!base || !model) return null;
  return async ({ system, prompt }) => {
    const headers = { "Content-Type": "application/json" };
    if (env.LLM_API_KEY) headers.Authorization = `Bearer ${env.LLM_API_KEY}`;
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const data = await res.json();
    return { text: data.choices?.[0]?.message?.content || "", model, usage: data.usage || null };
  };
}
