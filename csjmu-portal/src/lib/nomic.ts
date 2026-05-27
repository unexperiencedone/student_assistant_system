export const NOMIC_EMBED_URL = "https://api.nomic.ai/v1/embeddings";

export async function embedText(text: string) {
  const apiKey = process.env.NOMIC_API_KEY;
  if (!apiKey) {
    throw new Error("NOMIC_API_KEY is not configured.");
  }

  const response = await fetch(NOMIC_EMBED_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "nomic-embed-text",
      input: text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Nomic embed request failed: ${response.status} ${body}`);
  }

  const data = await response.json();
  return data?.embeddings?.[0]?.embedding as number[];
}
