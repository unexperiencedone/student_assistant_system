import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

export async function bedrockComplete(prompt: string, systemPrompt?: string): Promise<string> {
  const modelId = process.env.AWS_MODEL_ID || "mistral.magistral-small-2509";
  try {
    const command = new ConverseCommand({
      modelId,
      messages: [
        {
          role: "user",
          content: [{ text: prompt }],
        },
      ],
      system: systemPrompt ? [{ text: systemPrompt }] : undefined,
      inferenceConfig: {
        maxTokens: 1200,
        temperature: 0.4,
      },
    });

    const response = await client.send(command);
    const text = response.output?.message?.content?.[0]?.text;
    if (text) {
      return text;
    }
    throw new Error("Empty response output from Bedrock converse");
  } catch (error) {
    console.error("Failed to complete request via Bedrock:", error);
    throw error;
  }
}
