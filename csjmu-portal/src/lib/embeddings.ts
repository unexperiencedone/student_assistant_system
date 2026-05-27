import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

export async function embedText(text: string): Promise<number[]> {
  try {
    const command = new InvokeModelCommand({
      modelId: "amazon.titan-embed-text-v1",
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify({
        inputText: text,
      }),
    });

    const response = await client.send(command);
    const body = JSON.parse(new TextDecoder().decode(response.body));
    if (body && body.embedding && Array.isArray(body.embedding)) {
      return body.embedding;
    }
    throw new Error("Invalid embedding response structure from Bedrock");
  } catch (error) {
    console.error("Bedrock Titan embedding error:", error);
    throw error;
  }
}

