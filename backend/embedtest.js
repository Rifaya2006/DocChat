import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();

console.log("Key starts with:", process.env.GEMINI_API_KEY?.slice(0, 8));
console.log("Key length:", process.env.GEMINI_API_KEY?.length);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

try {
  const result = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: "hello world",
    config: { outputDimensionality: 768 },
  });
  console.log("SUCCESS! Embedding length:", result.embeddings[0].values.length);
} catch (e) {
  console.log("FAILED:", e.message?.slice(0, 300));
}