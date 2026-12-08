import { useState, useEffect, useRef } from "react";
const API_URL = "https://docchat-backend-us.onrender.com";
const C = {
  bg: "#E4F4F8",
  bgDeep: "#d0ecf4",
  sidebar: "#ffffff",
  sidebarBorder: "#c8e8f0",
  surface: "#ffffff",
  surfaceHover: "#f0fafd",
  border: "#c8e8f0",
  primary: "#2A7387",
  accent: "#5EB0C8",
  deep: "#0C3846",
  text: "#0C3846",
  textMuted: "#2A7387",
  textDim: "#7ab8cc",
  success: "#1a8a5a",
  error: "#cc3333",
};

// ---------------------------------------------------------------------------
// NEW: every browser gets its own random id, saved in localStorage.
// It is sent with every request so the backend only returns YOUR documents.
// ---------------------------------------------------------------------------
const getUserId = () => {
  try {
    let id = localStorage.getItem("docchat_user_id");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("docchat_user_id", id);
    }
    return id;
  } catch {
    // If the browser blocks storage, this id works for the current visit only
    return crypto.randomUUID();
  }
};
const USER_ID = getUserId();

// NEW: use api("/path", options) instead of fetch(`${API_URL}/path`, options)
const api = (path, options = {}) =>
  fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), "x-user-id": USER_ID },
  });

export default function App() {
  // NEW: mobile detection + sidebar starts closed on phones
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [result, setResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [activeTool, setActiveTool] = useState("upload");
  const [instructions, setInstructions] = useState("");
  const [writerDocId, setWriterDocId] = useState("");
  const [documents, setDocuments] = useState([]);
  const [writing, setWriting] = useState(false);
  const [writtenContent, setWrittenContent] = useState(null);
  const [copied, setCopied] = useState(false);
  const [activeDocId, setActiveDocId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const chatEndRef = useRef(null);
  const summaryRef = useRef(null);
  const fileInputRef = useRef(null);
  const uploadScrollRef = useRef(null);

  // NEW: watch screen size; close drawer when going to mobile, open on desktop
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e) => {
      setIsMobile(e.matches);
      setSidebarOpen(!e.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // NEW: close the drawer after picking something (phones only)
  const closeOnMobile = () => {
    if (isMobile) setSidebarOpen(false);
  };

  useEffect(() => { fetchDocuments(); }, []);
  useEffect(() => { if (result) fetchDocuments(); }, [result]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatLoading]);
  useEffect(() => {
    if (summary && summaryRef.current) {
      setTimeout(() => {
        summaryRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [summary]);
  useEffect(() => {
    const close = (e) => {
      if (!e.target.closest?.(".doc-menu")) setOpenMenuId(null);
    };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  const fetchDocuments = () => {
    api("/documents")
      .then(r => r.json())
      .then(data => { if (data.success) setDocuments(data.documents); })
      .catch(console.error);
  };

  const handleDelete = async (docId) => {
    setOpenMenuId(null);
    try {
      const res = await api(`/documents/${docId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      fetchDocuments();
      if (activeDocId === docId) {
        setResult(null); setActiveDocId(null);
        setMessages([]); setSummary(null);
      }
    } catch (err) { setError("Delete failed: " + err.message); }
  };

  const handleOpenInChat = (doc) => {
    closeOnMobile();
    setOpenMenuId(null);
    setResult({ documentId: doc.id, filename: doc.filename, pageCount: null });
    setActiveDocId(doc.id);
    setMessages([]); setSummary(null); setError(null);
    setActiveTool("chat");
  };

  const handleReupload = () => {
    closeOnMobile();
    setOpenMenuId(null);
    setActiveTool("upload");
    setResult(null); setSummary(null);
    setMessages([]); setError(null); setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setResult(null); setSummary(null);
    setError(null); setMessages([]);
  };

  const handleUpload = async () => {
    if (!file) { setError("Please select a PDF file first."); return; }
    setLoading(true); setError(null);
    setSummary(null); setMessages([]);
    const formData = new FormData();
    formData.append("pdf", file);
    try {
      const res = await api("/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResult(data); setActiveDocId(data.documentId);
      fetchDocuments();
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  // CHANGED: sends documentId (not text), so it works for ANY selected document
  const handleSummarize = async () => {
    if (!result?.documentId) return;
    setSummarizing(true); setError(null); setSummary(null);
    try {
      const res = await api("/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: result.documentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Summarize failed");
      setSummary(data.summary);
    } catch (err) { setError(err.message); }
    finally { setSummarizing(false); }
  };

  const handleChat = async () => {
    if (!question.trim() || !result?.documentId) return;
    const q = question;
    setMessages(prev => [...prev, { role: "user", content: q }]);
    setQuestion(""); setChatLoading(true); setError(null);
    try {
      const res = await api("/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, documentId: result.documentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chat failed");
      setMessages(prev => [...prev, { role: "assistant", content: data.answer }]);
    } catch (err) { setError(err.message); }
    finally { setChatLoading(false); }
  };

  const handleWrite = async () => {
    if (!instructions.trim()) return;
    setWriting(true); setError(null); setWrittenContent(null);
    try {
      const res = await api("/write", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions, documentId: writerDocId || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Write failed");
      setWrittenContent(data.content);
    } catch (err) { setError(err.message); }
    finally { setWriting(false); }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(writtenContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleChat(); }
  };

  const tools = [
    { id: "upload", icon: "📄", label: "Upload & Summary" },
    { id: "chat", icon: "💬", label: "Chat" },
    { id: "writer", icon: "✍️", label: "AI Writer" },
  ];

  const inp = {
    width: "100%", padding: "11px 16px", borderRadius: "10px",
    border: `1.5px solid ${C.border}`, backgroundColor: C.surface,
    color: C.text, fontSize: "14px", outline: "none",
    boxSizing: "border-box", fontFamily: "'Segoe UI', sans-serif",
  };

  const primaryBtn = (disabled) => ({
    padding: "11px 28px", borderRadius: "9px", border: "none",
    fontWeight: "700", fontSize: "14px",
    cursor: disabled ? "not-allowed" : "pointer",
    background: disabled ? C.bgDeep : `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
    color: disabled ? C.textDim : "#fff",
    opacity: disabled ? 0.6 : 1, transition: "all 0.2s",
  });

  const outlineBtn = (disabled) => ({
    padding: "11px 28px", borderRadius: "9px",
    border: `1.5px solid ${disabled ? C.textDim : C.primary}`,
    background: "transparent", color: disabled ? C.textDim : C.primary,
    fontSize: "14px", fontWeight: "600",
    cursor: disabled ? "not-allowed" : "pointer", transition: "all 0.2s",
  });

  const SidebarIcon = () => (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
      <rect x="1.5" y="1.5" width="17" height="17" rx="3.5" stroke={C.textMuted} strokeWidth="1.6"/>
      <line x1="7" y1="1.5" x2="7" y2="18.5" stroke={C.textMuted} strokeWidth="1.6"/>
      <circle cx="4" cy="7.5" r="1" fill={C.textMuted}/>
      <circle cx="4" cy="10" r="1" fill={C.textMuted}/>
      <circle cx="4" cy="12.5" r="1" fill={C.textMuted}/>
    </svg>
  );

  return (
    <div style={{
      display: "flex", height: "100dvh", width: "100vw",
      backgroundColor: C.bg, color: C.text,
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      overflow: "hidden", margin: 0, padding: 0,
    }}>

      {/* NEW: dark overlay behind the drawer on phones. Tap it to close. */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed", inset: 0, zIndex: 999,
            backgroundColor: "rgba(12,56,70,0.45)",
          }}
        />
      )}

      {/* SIDEBAR: slide-over drawer on mobile, normal column on desktop */}
      <div style={isMobile ? {
        position: "fixed", top: 0, left: 0, bottom: 0,
        width: "min(80vw, 300px)", zIndex: 1000,
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
        transition: "transform 0.25s ease",
        backgroundColor: C.sidebar,
        borderRight: `1.5px solid ${C.sidebarBorder}`,
        display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden",
        boxShadow: sidebarOpen ? "4px 0 24px rgba(12,56,70,0.25)" : "none",
      } : {
        width: sidebarOpen ? "clamp(200px, 25vw, 260px)" : "0px",
        minWidth: sidebarOpen ? "clamp(200px, 25vw, 260px)" : "0px",
        backgroundColor: C.sidebar,
        borderRight: sidebarOpen ? `1.5px solid ${C.sidebarBorder}` : "none",
        display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden",
        transition: "width 0.25s ease, min-width 0.25s ease",
        boxShadow: sidebarOpen ? "2px 0 12px rgba(12,56,70,0.08)" : "none",
        flexShrink: 0,
      }}>

        {/* Logo */}
        <div style={{
          padding: "14px 16px",
          borderBottom: `1.5px solid ${C.sidebarBorder}`,
          display: "flex", alignItems: "center", gap: "0px",
          minHeight: "64px", overflow: "hidden",
        }}>
          <img src="/logo.png" alt="DocChat" style={{
            width: isMobile ? "64px" : "90px", height: isMobile ? "64px" : "90px",
            objectFit: "contain", flexShrink: 0,
            filter: "drop-shadow(0 2px 8px rgba(42,115,135,0.35))",
          }} />
          <div style={{ overflow: "hidden" }}>
            <div style={{
              fontSize: isMobile ? "22px" : "25px", fontWeight: "900", letterSpacing: "-0.5px",
              background: `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              lineHeight: 1.1, whiteSpace: "nowrap",
            }}>DocChat</div>
            <div style={{ fontSize: "10px", color: C.textMuted, marginTop: "1px", whiteSpace: "nowrap" }}>
              AI Document Assistant
            </div>
          </div>
        </div>

        {/* New Chat */}
        <div style={{ padding: "12px" }}>
          <button onClick={() => {
            setResult(null); setActiveDocId(null); setMessages([]);
            setSummary(null); setError(null); setFile(null);
            setActiveTool("upload");
            closeOnMobile();
          }} style={{
            width: "100%", padding: "9px 12px", borderRadius: "8px",
            border: `1.5px solid ${C.accent}`, background: "transparent",
            color: C.primary, cursor: "pointer", fontSize: "13px",
            fontWeight: "600", display: "flex", alignItems: "center",
            justifyContent: "center", gap: "6px", whiteSpace: "nowrap",
          }}>
            + New Chat
          </button>
        </div>

        {/* Tools */}
        <div style={{ padding: "4px 10px 6px" }}>
          <div style={{ fontSize: "10px", color: C.textDim, fontWeight: "700", letterSpacing: "1.2px", marginBottom: "6px", paddingLeft: "8px" }}>
            TOOLS
          </div>
          {tools.map(tool => (
            <button key={tool.id} onClick={() => { setActiveTool(tool.id); closeOnMobile(); }} style={{
              width: "100%", display: "flex", alignItems: "center", gap: "10px",
              padding: "9px 12px", borderRadius: "8px", border: "none",
              backgroundColor: activeTool === tool.id ? "#e8f6fa" : "transparent",
              color: activeTool === tool.id ? C.primary : C.textMuted,
              cursor: "pointer", fontSize: "13px",
              fontWeight: activeTool === tool.id ? "700" : "400",
              marginBottom: "2px", textAlign: "left", transition: "all 0.15s",
              borderLeft: activeTool === tool.id ? `3px solid ${C.primary}` : "3px solid transparent",
            }}>
              <span>{tool.icon}</span>
              <span style={{ whiteSpace: "nowrap" }}>{tool.label}</span>
            </button>
          ))}
        </div>

        <div style={{ height: "1px", backgroundColor: C.sidebarBorder, margin: "6px 10px" }} />

        {/* Documents */}
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 10px" }}>
          <div style={{ fontSize: "10px", color: C.textDim, fontWeight: "700", letterSpacing: "1.2px", marginBottom: "6px", paddingLeft: "8px" }}>
            DOCUMENTS
          </div>
          {documents.length === 0 ? (
            <div style={{ padding: "16px", color: C.textDim, fontSize: "12px", textAlign: "center" }}>
              No documents yet
            </div>
          ) : (
            documents.map(doc => (
              <div key={doc.id} className="doc-menu" style={{ position: "relative", marginBottom: "2px" }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  padding: "8px 10px", borderRadius: "8px",
                  backgroundColor: activeDocId === doc.id ? "#e8f6fa" : "transparent",
                  borderLeft: activeDocId === doc.id ? `3px solid ${C.accent}` : "3px solid transparent",
                  transition: "all 0.15s",
                }}>
                  <span style={{ fontSize: "13px", flexShrink: 0 }}>📄</span>
                  <span onClick={() => handleOpenInChat(doc)} style={{
                    overflow: "hidden", textOverflow: "ellipsis",
                    whiteSpace: "nowrap", flex: 1, fontSize: "12px",
                    color: activeDocId === doc.id ? C.text : C.textMuted,
                    cursor: "pointer",
                  }}>{doc.filename}</span>
                  <button
                    className="doc-menu"
                    onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === doc.id ? null : doc.id); }}
                    style={{ background: "none", border: "none", cursor: "pointer", color: C.textMuted, fontSize: "18px", padding: "0 2px", lineHeight: 1, flexShrink: 0 }}
                  >⋯</button>
                </div>

                {openMenuId === doc.id && (
                  <div className="doc-menu" style={{
                    position: "absolute", right: "4px", top: "36px", zIndex: 999,
                    backgroundColor: C.surface, border: `1.5px solid ${C.border}`,
                    borderRadius: "10px", boxShadow: "0 8px 24px rgba(12,56,70,0.15)",
                    minWidth: "160px", overflow: "hidden",
                  }}>
                    {[
                      { icon: "💬", label: "Open in Chat", action: () => handleOpenInChat(doc) },
                      { icon: "🔄", label: "Re-upload", action: () => handleReupload() },
                    ].map(item => (
                      <button key={item.label} onClick={item.action} style={{
                        width: "100%", padding: "10px 14px", border: "none",
                        backgroundColor: "transparent", color: C.text,
                        cursor: "pointer", fontSize: "13px", textAlign: "left",
                        display: "flex", alignItems: "center", gap: "8px",
                      }}
                        onMouseOver={e => e.currentTarget.style.backgroundColor = C.surfaceHover}
                        onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                      >{item.icon} {item.label}</button>
                    ))}
                    <div style={{ height: "1px", backgroundColor: C.border }} />
                    <button onClick={() => handleDelete(doc.id)} style={{
                      width: "100%", padding: "10px 14px", border: "none",
                      backgroundColor: "transparent", color: C.error,
                      cursor: "pointer", fontSize: "13px", textAlign: "left",
                      display: "flex", alignItems: "center", gap: "8px",
                    }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = "#fff0f0"}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                    >🗑️ Delete</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div style={{ padding: "10px 16px", borderTop: `1px solid ${C.sidebarBorder}`, fontSize: "11px", color: C.textDim, textAlign: "center" }}>
          DocChat v1.0
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden",
        backgroundColor: C.bg, minWidth: 0,
      }}>

        {/* Top bar */}
        <div style={{
          padding: "0 16px", height: "54px",
          display: "flex", alignItems: "center",
          borderBottom: `1.5px solid ${C.sidebarBorder}`,
          backgroundColor: C.sidebar, flexShrink: 0,
          boxShadow: "0 2px 8px rgba(12,56,70,0.06)",
          gap: "12px",
        }}>
          {/* Hamburger toggle */}
          <button onClick={() => setSidebarOpen(o => !o)} style={{
            background: "none", border: "none",
            cursor: "pointer", padding: "6px",
            borderRadius: "6px", flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <SidebarIcon />
          </button>

          {/* Show logo + title in topbar when sidebar is closed (hidden on phones to save space) */}
          {!sidebarOpen && !isMobile && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
              <img src="/logo.png" alt="DocChat" style={{
                width: "28px", height: "28px", objectFit: "contain",
                filter: "drop-shadow(0 1px 4px rgba(42,115,135,0.3))",
              }} />
              <span style={{
                fontSize: "17px", fontWeight: "900", letterSpacing: "-0.3px",
                background: `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>DocChat</span>
            </div>
          )}

          <div style={{ fontSize: "14px", fontWeight: "700", color: C.deep, whiteSpace: "nowrap" }}>
            {tools.find(t => t.id === activeTool)?.icon}{" "}
            {tools.find(t => t.id === activeTool)?.label}
          </div>

          {result && (
            <div style={{
              marginLeft: "auto", fontSize: "11px", color: C.primary,
              background: "#e8f6fa", padding: "4px 12px",
              borderRadius: "20px", border: `1px solid ${C.border}`,
              fontWeight: "600", whiteSpace: "nowrap", overflow: "hidden",
              textOverflow: "ellipsis", maxWidth: isMobile ? "110px" : "200px",
            }}>
              📄 {result.filename}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div style={{
            margin: "14px 16px 0", padding: "11px 16px",
            backgroundColor: "#fff0f0", border: `1px solid ${C.error}`,
            borderRadius: "8px", color: C.error, fontSize: "13px", flexShrink: 0,
          }}>
            ❌ {error}
          </div>
        )}

        {/* Content area */}
        <div style={{
          flex: 1,
          overflowY: activeTool === "chat" ? "hidden" : "auto",
          display: "flex",
          flexDirection: "column",
          alignItems: activeTool !== "chat" ? "center" : "stretch",
        }} ref={activeTool === "upload" ? uploadScrollRef : null}>

          {/* UPLOAD TAB */}
          {activeTool === "upload" && (
            <div style={{
              padding: "clamp(16px, 4vw, 36px) clamp(16px, 5vw, 48px)",
              width: "100%", maxWidth: "860px", boxSizing: "border-box",
            }}>

              <div style={{ textAlign: "center", marginBottom: "28px" }}>
                <h1 style={{
                  fontSize: "clamp(22px, 4vw, 34px)", fontWeight: "900",
                  margin: "0 0 10px", color: C.deep, lineHeight: 1.2,
                }}>
                  📄 Understand any document instantly
                </h1>
                <p style={{ color: C.textMuted, fontSize: "clamp(13px, 2vw, 16px)", margin: 0, fontWeight: "500" }}>
                  Upload a PDF — summarize it, chat with it, write from it
                </p>
              </div>

              {/* Tool tabs */}
              <div style={{
                display: "flex", gap: "4px", justifyContent: "center",
                background: C.surface, padding: "6px", borderRadius: "12px",
                border: `1.5px solid ${C.border}`,
                width: "fit-content", maxWidth: "100%", boxSizing: "border-box",
                margin: "0 auto 28px",
                flexWrap: "wrap",
              }}>
                {tools.map(tool => (
                  <button key={tool.id} onClick={() => setActiveTool(tool.id)} style={{
                    padding: "8px clamp(10px, 2vw, 20px)", borderRadius: "8px", border: "none",
                    background: activeTool === tool.id
                      ? `linear-gradient(135deg, ${C.primary}, ${C.deep})`
                      : "transparent",
                    color: activeTool === tool.id ? "#fff" : C.textMuted,
                    cursor: "pointer", fontSize: "clamp(11px, 1.5vw, 13px)",
                    fontWeight: "600", transition: "all 0.2s", whiteSpace: "nowrap",
                  }}>
                    {tool.icon} {tool.label}
                  </button>
                ))}
              </div>

              {/* Upload grid */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "16px", marginBottom: "20px",
              }}>
                <label htmlFor="fileInput" style={{
                  display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "center",
                  border: `2px dashed ${C.accent}`, borderRadius: "14px",
                  padding: "clamp(24px, 5vw, 40px) 20px", textAlign: "center",
                  cursor: "pointer", backgroundColor: C.surface,
                }}>
                  <div style={{ fontSize: "38px", marginBottom: "10px" }}>📂</div>
                  <p style={{ color: C.textMuted, margin: "0 0 12px", fontSize: "14px", fontWeight: "500" }}>
                    Drop a file or
                  </p>
                  <span style={{
                    padding: "8px 22px", borderRadius: "8px",
                    border: `1.5px solid ${C.primary}`,
                    color: C.primary, fontSize: "13px", fontWeight: "600",
                  }}>Upload ↑</span>
                  {file && <p style={{ marginTop: "10px", color: C.primary, fontSize: "12px", wordBreak: "break-word" }}>✓ {file.name}</p>}
                </label>
                <input type="file" accept=".pdf" onChange={handleFileChange} id="fileInput" ref={fileInputRef} style={{ display: "none" }} />

                <div style={{
                  border: `1.5px solid ${C.border}`, borderRadius: "14px",
                  padding: "clamp(16px, 3vw, 28px) 22px", backgroundColor: C.surface,
                  display: "flex", flexDirection: "column", justifyContent: "center",
                }}>
                  <p style={{ color: C.textMuted, margin: "0 0 14px", fontSize: "13px", fontWeight: "600" }}>
                    With DocChat you can:
                  </p>
                  {[
                    "✨ Get an instant AI summary",
                    "💬 Chat and ask questions",
                    "✍️ Generate emails, notes & essays",
                  ].map(item => (
                    <div key={item} style={{ fontSize: "13px", color: C.text, marginBottom: "10px", lineHeight: "1.4" }}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
                <button onClick={handleUpload} disabled={loading || !file} style={primaryBtn(loading || !file)}>
                  {loading ? "⏳ Uploading & embedding..." : "🚀 Upload PDF"}
                </button>
                {result && (
                  <button onClick={handleSummarize} disabled={summarizing} style={outlineBtn(summarizing)}>
                    {summarizing ? "⏳ Summarizing..." : "✨ Summarize"}
                  </button>
                )}
              </div>

              {result && (
                <div style={{
                  padding: "13px 16px", backgroundColor: "#e8f6fa",
                  borderRadius: "10px", border: `1.5px solid ${C.accent}`,
                  marginBottom: "20px", fontSize: "13px",
                  display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap",
                }}>
                  <span style={{ color: C.success, fontSize: "16px" }}>✅</span>
                  <div style={{ flex: 1, minWidth: "120px" }}>
                    <strong style={{ color: C.deep, wordBreak: "break-word" }}>{result.filename}</strong>
                    <span style={{ color: C.textMuted, marginLeft: "8px" }}>
                      {result.pageCount ? `${result.pageCount} pages · ` : ""}Ready
                    </span>
                  </div>
                  <button onClick={() => setActiveTool("chat")} style={{
                    padding: "6px 14px", borderRadius: "7px",
                    background: `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
                    border: "none", color: "#fff", fontSize: "12px",
                    cursor: "pointer", fontWeight: "700", whiteSpace: "nowrap",
                  }}>Chat now →</button>
                </div>
              )}

              {/* Summary auto-scrolls here */}
              {summary && (
                <div ref={summaryRef} style={{
                  backgroundColor: C.surface, border: `1.5px solid ${C.border}`,
                  borderLeft: `4px solid ${C.primary}`, borderRadius: "12px", padding: "22px",
                }}>
                  <h3 style={{ margin: "0 0 14px", color: C.primary, fontSize: "14px", fontWeight: "700" }}>
                    ✨ Document Summary
                  </h3>
                  <pre style={{
                    whiteSpace: "pre-wrap", wordBreak: "break-word",
                    fontFamily: "'Segoe UI', sans-serif",
                    fontSize: "13px", lineHeight: "1.9", color: C.text, margin: 0,
                  }}>{summary}</pre>
                </div>
              )}
            </div>
          )}

          {/* CHAT TAB */}
          {activeTool === "chat" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", width: "100%" }}>
              {!result ? (
                <div style={{
                  flex: 1, display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "center", color: C.textMuted,
                  padding: "20px",
                }}>
                  <div style={{ fontSize: "44px", marginBottom: "14px" }}>📄</div>
                  <p style={{ fontSize: "14px", marginBottom: "12px", fontWeight: "500", textAlign: "center" }}>No document selected</p>
                  <button onClick={() => setActiveTool("upload")} style={{ ...primaryBtn(false), padding: "10px 22px" }}>
                    Upload a PDF →
                  </button>
                </div>
              ) : (
                <>
                  <div style={{
                    flex: 1, overflowY: "auto", padding: "20px 16px",
                    display: "flex", flexDirection: "column",
                    WebkitOverflowScrolling: "touch",
                  }}>
                    <div style={{ maxWidth: "760px", width: "100%", margin: "0 auto" }}>
                      {messages.length === 0 && (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: "40px", color: C.textMuted }}>
                          <img src="/logo.png" alt="logo" style={{ width: "52px", height: "52px", objectFit: "contain", marginBottom: "12px" }} />
                          <p style={{ fontSize: "15px", fontWeight: "600", color: C.deep, textAlign: "center", wordBreak: "break-word" }}>
                            Ask anything about <span style={{ color: C.primary }}>{result.filename}</span>
                          </p>
                          <div style={{ display: "flex", gap: "8px", marginTop: "14px", flexWrap: "wrap", justifyContent: "center" }}>
                            {["Summarize this document", "What are the key points?", "Explain the main topic"].map(q => (
                              <button key={q} onClick={() => setQuestion(q)} style={{
                                padding: "8px 14px", borderRadius: "20px",
                                border: `1.5px solid ${C.border}`,
                                background: C.surface, color: C.textMuted,
                                cursor: "pointer", fontSize: "12px", fontWeight: "500",
                              }}>{q}</button>
                            ))}
                          </div>
                        </div>
                      )}
                      {messages.map((msg, i) => (
                        <div key={i} style={{
                          marginBottom: "16px", display: "flex",
                          justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                          gap: "8px", alignItems: "flex-end",
                        }}>
                          {msg.role === "assistant" && (
                            <img src="/logo.png" alt="AI" style={{
                              width: "26px", height: "26px", borderRadius: "50%",
                              objectFit: "contain", border: `1px solid ${C.border}`,
                              flexShrink: 0, background: C.surface, padding: "2px",
                            }} />
                          )}
                          <div style={{
                            maxWidth: isMobile ? "85%" : "72%", padding: "11px 15px",
                            borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                            background: msg.role === "user"
                              ? `linear-gradient(135deg, ${C.primary}, ${C.deep})`
                              : C.surface,
                            border: msg.role === "assistant" ? `1.5px solid ${C.border}` : "none",
                            fontSize: "13px", lineHeight: "1.7", whiteSpace: "pre-wrap",
                            color: msg.role === "user" ? "#fff" : C.text,
                            boxShadow: "0 2px 8px rgba(12,56,70,0.08)",
                            wordBreak: "break-word",
                          }}>
                            {msg.content}
                          </div>
                          {msg.role === "user" && (
                            <div style={{
                              width: "26px", height: "26px", borderRadius: "50%",
                              background: `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
                              display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: "11px", flexShrink: 0, color: "#fff", fontWeight: "700",
                            }}>U</div>
                          )}
                        </div>
                      ))}
                      {chatLoading && (
                        <div style={{ display: "flex", gap: "8px", alignItems: "flex-end", marginBottom: "16px" }}>
                          <img src="/logo.png" alt="AI" style={{
                            width: "26px", height: "26px", borderRadius: "50%",
                            objectFit: "contain", border: `1px solid ${C.border}`,
                            background: C.surface, padding: "2px",
                          }} />
                          <div style={{
                            padding: "11px 15px", borderRadius: "18px 18px 18px 4px",
                            background: C.surface, border: `1.5px solid ${C.border}`,
                            color: C.textMuted, fontSize: "13px",
                          }}>Thinking...</div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  </div>

                  {/* Chat input */}
                  <div style={{
                    padding: "12px 16px",
                    borderTop: `1.5px solid ${C.sidebarBorder}`,
                    backgroundColor: C.sidebar, flexShrink: 0,
                  }}>
                    <div style={{ maxWidth: "760px", margin: "0 auto", display: "flex", gap: "8px" }}>
                      <input
                        type="text" value={question}
                        onChange={e => setQuestion(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={`Ask about ${result.filename}...`}
                        disabled={chatLoading}
                        style={{ ...inp, padding: "12px 16px", borderRadius: "12px", fontSize: "14px", minWidth: 0 }}
                      />
                      <button onClick={handleChat} disabled={chatLoading || !question.trim()} style={{
                        padding: "12px 18px", borderRadius: "10px", border: "none",
                        background: chatLoading || !question.trim()
                          ? C.bgDeep
                          : `linear-gradient(135deg, ${C.primary}, ${C.deep})`,
                        color: chatLoading || !question.trim() ? C.textDim : "#fff",
                        cursor: chatLoading || !question.trim() ? "not-allowed" : "pointer",
                        fontSize: "13px", fontWeight: "700", flexShrink: 0, whiteSpace: "nowrap",
                      }}>Send ➤</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* WRITER TAB */}
          {activeTool === "writer" && (
            <div style={{
              padding: "clamp(16px, 4vw, 36px) clamp(16px, 5vw, 48px)",
              width: "100%", maxWidth: "860px", boxSizing: "border-box",
            }}>
              <h2 style={{ margin: "0 0 4px", fontSize: "clamp(18px, 3vw, 22px)", fontWeight: "800", color: C.deep }}>
                AI Writer
              </h2>
              <p style={{ margin: "0 0 24px", color: C.textMuted, fontSize: "13px" }}>
                Generate emails, essays, notes — optionally grounded in your documents
              </p>

              <div style={{ marginBottom: "18px" }}>
                <label style={{ display: "block", marginBottom: "7px", fontSize: "11px", color: C.textMuted, fontWeight: "700", letterSpacing: "0.8px" }}>
                  📎 REFERENCE A PDF (OPTIONAL)
                </label>
                <select value={writerDocId} onChange={e => setWriterDocId(e.target.value)} style={{ ...inp }}>
                  <option value="">No PDF — write from scratch</option>
                  {documents.map(doc => (
                    <option key={doc.id} value={doc.id}>{doc.filename}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: "18px" }}>
                <label style={{ display: "block", marginBottom: "7px", fontSize: "11px", color: C.textMuted, fontWeight: "700", letterSpacing: "0.8px" }}>
                  ✍️ WHAT DO YOU WANT TO WRITE?
                </label>
                <textarea
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="e.g. Write a summary email about this document for my professor..."
                  rows={5}
                  style={{ ...inp, resize: "vertical", lineHeight: "1.6", padding: "13px 16px" }}
                />
              </div>

              <button onClick={handleWrite} disabled={writing || !instructions.trim()} style={primaryBtn(writing || !instructions.trim())}>
                {writing ? "⏳ Writing..." : "✍️ Generate"}
              </button>

              {writtenContent && (
                <div style={{ marginTop: "24px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                    <h3 style={{ margin: 0, color: C.primary, fontSize: "14px", fontWeight: "700" }}>Generated Content</h3>
                    <button onClick={handleCopy} style={{
                      padding: "6px 16px", borderRadius: "7px",
                      border: `1.5px solid ${copied ? C.success : C.border}`,
                      background: "transparent", color: copied ? C.success : C.textMuted,
                      cursor: "pointer", fontSize: "12px",
                    }}>
                      {copied ? "✅ Copied!" : "📋 Copy"}
                    </button>
                  </div>
                  <div style={{
                    backgroundColor: C.surface, border: `1.5px solid ${C.border}`,
                    borderLeft: `4px solid ${C.accent}`, borderRadius: "12px", padding: "22px",
                    fontSize: "13px", lineHeight: "1.9", whiteSpace: "pre-wrap", color: C.text,
                    wordBreak: "break-word",
                  }}>
                    {writtenContent}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}