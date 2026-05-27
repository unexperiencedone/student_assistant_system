const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function groqComplete(prompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.warn("GROQ_API_KEY is not configured. Falling back to mock responses.");
    return `[Mock Answer] Please configure GROQ_API_KEY in your env. You asked: "${prompt.slice(0, 100)}..."`;
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content: "You are a helpful academic assistant for CSJMU university students. Provide concise, clear, and helpful answers strictly based on the provided context.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(`Groq completion error: ${response.status} - ${errorBody}`);
      throw new Error(`Groq API returned status ${response.status}`);
    }

    const data = await response.json();
    return data?.choices?.[0]?.message?.content || "No response content generated.";
  } catch (error) {
    console.error("Failed to complete request via Groq:", error);
    throw error;
  }
}
