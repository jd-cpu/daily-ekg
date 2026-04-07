import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const { diagnosis, difficultyClass, selected, isCorrect } =
    await req.json();

  const diffLabel = ["", "Basic", "Intermediate", "Advanced"][difficultyClass] ?? "Intermediate";

  const prompt = `You are a clinical ECG educator. A student just reviewed an ECG.

Diagnosis: ${diagnosis} (Class ${difficultyClass}/3 — ${diffLabel})
Student answered: "${selected}" — ${isCorrect ? "CORRECT ✓" : `INCORRECT ✗ (correct answer: "${diagnosis}")`}

Write a concise teaching point (3–4 sentences) covering:
1. Key ECG features that identify this diagnosis
2. Underlying mechanism or pathophysiology
3. One important clinical or management pearl

Be direct and clinical. No preamble or closing remarks.`;

  const stream = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 400,
    stream: true,
    messages: [{ role: "user", content: prompt }],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          controller.enqueue(encoder.encode(event.delta.text));
        }
      }
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
