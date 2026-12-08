import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import fs from "fs";
import { PDFParse } from "pdf-parse";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
console.log("Loaded API key starts with:", process.env.GEMINI_API_KEY?.slice(0, 8));
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "50mb" }));

// ---------------------------------------------------------------------------
// NEW: identify each visitor by the anonymous id their browser sends
// ---------------------------------------------------------------------------
const requireUser = (req, res, next) => {
  const id = req.headers["x-user-id"];
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return res.status(401).json({ error: "Missing or invalid user id" });
  }
  req.userId = id;
  next();
};

// NEW: returns true only if this document belongs to this user
const ownsDocument = async (documentId, userId) => {
  const { data } = await supabase
    .from("documents")
    .select("id")
    .eq("id", documentId)
    .eq("user_id", userId)
    .maybeSingle();
  return !!data;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed"));
    }
  },
});

// Helper: call Gemini with retry
const geminiCall = async (prompt, retries = 3) => {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      return response.text;
    } catch (err) {
      const is503 = err.message?.includes("503") || err.message?.includes("UNAVAILABLE");
      if (is503 && i < retries - 1) {
        console.log(`Gemini busy, retrying in ${(i + 1) * 3}s...`);
        await new Promise(r => setTimeout(r, (i + 1) * 3000));
      } else {
        throw err;
      }
    }
  }
};

// Helper: get embedding for a text
const getEmbedding = async (text) => {
  console.log("Embedding text length:", text.length);
  console.log("Text preview:", text.slice(0, 50));
  const ai2 = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const result = await ai2.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
    config: {
      outputDimensionality: 768,
    },
  });
  return result.embeddings[0].values;
};

// Helper: chunk text into pieces
const chunkText = (text, chunkSize = 200, overlap = 20) => {
  const words = text.split(" ");
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    const chunk = words.slice(i, i + chunkSize).join(" ");
    chunks.push(chunk);
    i += chunkSize - overlap;
  }
  return chunks;
};

// Test route (public, no user needed)
app.get("/ping", (req, res) => {
  res.json({ ok: true, message: "DocChat backend is running!" });
});

// Upload route
app.post("/upload", requireUser, upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const fileBuffer = fs.readFileSync(req.file.path);
    const parser = new PDFParse({ data: fileBuffer });
    const result = await parser.getText();
    fs.unlinkSync(req.file.path);

    // Save document to Supabase, owned by this user
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .insert({ filename: req.file.originalname, user_id: req.userId })
      .select()
      .single();

    if (docError) throw new Error(docError.message);

    // Chunk the text
    const chunks = chunkText(result.text);
    console.log(`Created ${chunks.length} chunks, embedding now...`);

    // Embed each chunk and store in Supabase
    for (let i = 0; i < chunks.length; i++) {
      console.log(`Embedding chunk ${i + 1}/${chunks.length}`);
      const embedding = await getEmbedding(chunks[i]);
      const { error: chunkError } = await supabase
        .from("chunks")
        .insert({
          document_id: doc.id,
          content: chunks[i],
          embedding,
        });
      if (chunkError) throw new Error(chunkError.message);
    }

    console.log("All chunks embedded and stored!");

    // NOTE: we no longer send the full text back. Summarize reads it from the database.
    res.json({
      success: true,
      filename: req.file.originalname,
      pageCount: result.total,
      documentId: doc.id,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Summarize route (now works for ANY of your documents, by documentId)
app.post("/summarize", requireUser, async (req, res) => {
  try {
    const { documentId } = req.body;

    if (!documentId) {
      return res.status(400).json({ error: "documentId is required" });
    }
    if (!(await ownsDocument(documentId, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }

    // Rebuild the document text from its stored chunks
    const { data: rows, error: rowsError } = await supabase
      .from("chunks")
      .select("content")
      .eq("document_id", documentId)
      .order("id", { ascending: true });

    if (rowsError) throw new Error(rowsError.message);
    if (!rows || rows.length === 0) {
      return res.status(400).json({ error: "No content found for this document" });
    }

    const text = rows.map(r => r.content).join("\n");

    const chunkSize = 20000;
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }

    console.log(`Summarizing ${chunks.length} chunk(s)...`);

    const chunkSummaries = [];
    for (let i = 0; i < chunks.length; i++) {
      console.log(`Processing chunk ${i + 1}/${chunks.length}`);
      const summary = await geminiCall(
        `Summarize this portion of a document in 3-5 sentences, capturing the key points:\n\n${chunks[i]}`
      );
      chunkSummaries.push(summary);
    }

    const combinedSummaries = chunkSummaries.join("\n\n");
    const finalSummary = await geminiCall(
      `You are a helpful assistant. Based on these section summaries, create one comprehensive final summary.
      
      Format your response as:

      📄 OVERVIEW
      (2-3 sentence overview of the whole document)
      
      🔑 KEY POINTS
      (5-7 bullet points of the most important information)
      
      💡 CONCLUSION
      (1-2 sentences wrapping up the main takeaway)
      
      Section summaries:
      ${combinedSummaries}`
    );

    res.json({ success: true, summary: finalSummary });
  } catch (error) {
    console.error("Summarize error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Chat route
app.post("/chat", requireUser, async (req, res) => {
  try {
    const { question, documentId } = req.body;

    if (!question || !documentId) {
      return res.status(400).json({ error: "Question and documentId are required" });
    }
    if (!(await ownsDocument(documentId, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }

    // Embed the question
    console.log("Embedding question...");
    const questionEmbedding = await getEmbedding(question);

    // Search for similar chunks in Supabase
    console.log("Searching for relevant chunks...");
    const { data: relevantChunks, error: searchError } = await supabase.rpc(
      "match_chunks",
      {
        query_embedding: questionEmbedding,
        match_document_id: documentId,
        match_count: 5,
      }
    );

    if (searchError) throw new Error(searchError.message);

    // Build context from relevant chunks
    const context = relevantChunks.map(c => c.content).join("\n\n");

    // Save user message
    await supabase.from("messages").insert({
      document_id: documentId,
      role: "user",
      content: question,
    });

    // Generate answer
    console.log("Generating answer...");
    const answer = await geminiCall(
  `You are DocChat, a friendly and intelligent AI assistant that helps users understand documents. You have a warm, conversational personality like a knowledgeable friend — not a robot.

  RESPONSE STYLE RULES:
  - If the question is casual or a greeting (hi, hello, how are you, thanks etc.) → respond naturally and conversationally, no need to reference the document
  - If the question asks for a brief/short answer → keep it to 1-2 sentences max
  - If the question asks to explain something → give a clear explanation with an example if helpful
  - If the question asks for key points, list, or summary → use bullet points with a short intro line
  - If the question is specific and technical → answer precisely and directly
  - If the question is broad → give a structured answer with a short overview first
  - Always match the user's energy — if they're casual, be casual; if they're formal, be formal
  - Never start with "Certainly!" or "Of course!" — just answer naturally
  - Never say "Based on the context provided" — just answer as if you know it
  - Keep answers concise unless the question genuinely needs a detailed answer

  DOCUMENT CONTEXT:
  ${context}

  USER QUESTION: ${question}
  
  If the answer is not in the document context and it's not a casual conversation question, say: "I couldn't find that in the document — try asking something else about it!"`
);

    // Save assistant message
    await supabase.from("messages").insert({
      document_id: documentId,
      role: "assistant",
      content: answer,
    });

    res.json({ success: true, answer });
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get chat history
app.get("/messages/:documentId", requireUser, async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!(await ownsDocument(documentId, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("document_id", documentId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);

    res.json({ success: true, messages: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Write route
app.post("/write", requireUser, async (req, res) => {
  try {
    const { instructions, documentId } = req.body;

    if (!instructions) {
      return res.status(400).json({ error: "Instructions are required" });
    }

    // A document is optional here, but if one is given it must be yours
    if (documentId && !(await ownsDocument(documentId, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }

    let context = "";

    // If a document is selected, retrieve relevant chunks
    if (documentId) {
      console.log("Fetching context from document...");
      const instructionEmbedding = await getEmbedding(instructions);

      const { data: relevantChunks, error: searchError } = await supabase.rpc(
        "match_chunks",
        {
          query_embedding: instructionEmbedding,
          match_document_id: documentId,
          match_count: 5,
        }
      );

      if (searchError) throw new Error(searchError.message);
      context = relevantChunks.map(c => c.content).join("\n\n");
    }

    const prompt = context
      ? `You are an expert writer. Use the reference material below to write exactly what the user asks for.
        
        REFERENCE MATERIAL:
        ${context}
        
        USER INSTRUCTIONS:
        ${instructions}
        
        Write the content now, directly and naturally. No preamble.`
      : `You are an expert writer. Write exactly what the user asks for.
        
        USER INSTRUCTIONS:
        ${instructions}
        
        Write the content now, directly and naturally. No preamble.`;

    console.log("Generating written content...");
    const content = await geminiCall(prompt);

    res.json({ success: true, content });
  } catch (error) {
    console.error("Write error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get ONLY this user's documents
app.get("/documents", requireUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("documents")
      .select("id, filename, created_at")
      .eq("user_id", req.userId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    res.json({ success: true, documents: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete one of this user's documents
app.delete("/documents/:id", requireUser, async (req, res) => {
  try {
    const docId = parseInt(req.params.id);

    if (!(await ownsDocument(docId, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }

    await supabase.from("messages").delete().eq("document_id", docId);
    await supabase.from("chunks").delete().eq("document_id", docId);
    const { error } = await supabase.from("documents").delete().eq("id", docId);
    if (error) throw new Error(error.message);
    res.json({ success: true });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`DocChat backend running on port ${PORT}`);
});

export default app;