import { useState, useEffect, useRef } from "react";
const API_URL = "https://docchat-backend-us.onrender.com";

// ---------------------------------------------------------------------------
// Per-browser anonymous user id (each visitor only sees their own documents)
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
    return crypto.randomUUID();
  }
};
const USER_ID = getUserId();

const api = (path, options = {}) =>
  fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...(options.headers || {}), "x-user-id": USER_ID },
  });

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
const GRAD = "linear-gradient(135deg, #3b9dff 0%, #8b5cf6 100%)";
const RING = "linear-gradient(135deg, #38bdf8 0%, #8b5cf6 100%)";

const LIGHT = {
  mode: "light",
  appBg: "linear-gradient(135deg, #e6f0ff 0%, #efe9ff 55%, #fde7f1 100%)",
  sidebar: "#ffffff",
  topbar: "rgba(255,255,255,0.85)",
  surface: "#ffffff",
  surfaceAlt: "#f4f6ff",
  surfaceHover: "#eef1ff",
  border: "#e1e6f4",
  text: "#1b2340",
  muted: "#5b6585",
  dim: "#8e97b3",
  accent: "#6d5ae6",
  accentSoft: "rgba(109,90,230,0.10)",
  success: "#14915f",
  error: "#d13a3a",
  errorBg: "#fff1f1",
  shadow: "0 8px 28px rgba(80,90,160,0.12)",
  glow: "0 6px 20px rgba(99,102,241,0.35)",
  pdf: "#e5484d",
  dropBorder: "#a9b8f5",
};

const DARK = {
  mode: "dark",
  appBg:
    "radial-gradient(circle at 85% 95%, rgba(139,92,246,0.20), transparent 45%), radial-gradient(circle at 15% 5%, rgba(56,189,248,0.12), transparent 40%), #0a0f1f",
  sidebar: "#0d1425",
  topbar: "rgba(13,20,37,0.85)",
  surface: "#121b31",
  surfaceAlt: "#17213b",
  surfaceHover: "#1b2745",
  border: "rgba(148,163,255,0.20)",
  text: "#e8edff",
  muted: "#a3b1d6",
  dim: "#6f7ea6",
  accent: "#a78bfa",
  accentSoft: "rgba(139,92,246,0.18)",
  success: "#34d399",
  error: "#ff7b7b",
  errorBg: "rgba(255,90,90,0.10)",
  shadow: "0 8px 28px rgba(0,0,0,0.35)",
  glow: "0 6px 22px rgba(99,102,241,0.45)",
  pdf: "#ff6b6b",
  dropBorder: "rgba(129,140,248,0.55)",
};

const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem("docchat_theme");
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "light";
};

// ---------------------------------------------------------------------------
// Icons (inline SVG, no extra packages needed)
// ---------------------------------------------------------------------------
const ICONS = {
  plus: <path d="M12 5v14M5 12h14" />,
  "message-circle": <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  "file-up": (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M12 12v6" />
      <path d="m15 15-3-3-3 3" />
    </>
  ),
  "file-text": (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8M16 13H8M16 17H8" />
    </>
  ),
  "pen-line": (
    <>
      <path d="M12 20h9" />
      <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
    </>
  ),
  sparkles: (
    <>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </>
  ),
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </>
  ),
  "panel-left": (
    <>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </>
  ),
  refresh: (
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>
  ),
  send: (
    <>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </>
  ),
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </>
  ),
  "check-circle": (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  "arrow-right": (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5" />
      <path d="M12 3v12" />
    </>
  ),
  loader: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
};

const Ico = ({ name, size = 20, stroke = 1.8, className, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ flexShrink: 0, ...style }}
    aria-hidden="true"
  >
    {ICONS[name]}
  </svg>
);

// Folder illustration for the drop zone
const FolderArt = () => (
  <svg width="150" height="116" viewBox="0 0 150 116" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="fa-back" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8fc4ff" />
        <stop offset="1" stopColor="#a78bfa" />
      </linearGradient>
      <linearGradient id="fa-front" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#bfe0ff" />
        <stop offset="1" stopColor="#cdbdff" />
      </linearGradient>
    </defs>
    <path
      d="M14 30a8 8 0 0 1 8-8h30l10 10h58a8 8 0 0 1 8 8v58a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z"
      fill="url(#fa-back)"
      opacity=".9"
    />
    <g transform="translate(78 4)">
      <path
        d="M0 8a8 8 0 0 1 8-8h22l16 16v34a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z"
        fill="#ffffff"
        fillOpacity=".95"
        stroke="#8b5cf6"
        strokeOpacity=".45"
      />
      <path d="M30 0v10a6 6 0 0 0 6 6h10" stroke="#8b5cf6" strokeOpacity=".45" />
      <path
        d="M23 46V30M16 36l7-7 7 7"
        stroke="#6d5ae6"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <path
      d="M10 54a8 8 0 0 1 8-8h114a8 8 0 0 1 8 8l-6 44a8 8 0 0 1-8 7H24a8 8 0 0 1-8-7z"
      fill="url(#fa-front)"
      opacity=".96"
    />
  </svg>
);

// Cleans the AI summary (removes emoji / markdown asterisks) and lays it out
const renderSummary = (text, T) => {
  const cleaned = text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]+\s*/gu, "")
    .replace(/\*\*/g, "");
  return cleaned.split("\n").map((line, i) => {
    const t = line.trim();
    if (!t) return <div key={i} style={{ height: 8 }} />;
    if (/^(OVERVIEW|KEY POINTS|CONCLUSION)$/i.test(t)) {
      return (
        <div
          key={i}
          style={{
            color: T.accent, fontWeight: 700, fontSize: 12,
            letterSpacing: "0.8px", marginTop: i === 0 ? 0 : 6, marginBottom: 4,
          }}
        >
          {t.toUpperCase()}
        </div>
      );
    }
    const isBullet = /^[*\-•]\s+/.test(t);
    return (
      <div key={i} style={{ position: "relative", paddingLeft: isBullet ? 18 : 0 }}>
        {isBullet && <span style={{ position: "absolute", left: 4, color: T.accent }}>•</span>}
        {isBullet ? t.replace(/^[*\-•]\s+/, "") : t}
      </div>
    );
  });
};

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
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
  const [dragOver, setDragOver] = useState(false);
  const chatEndRef = useRef(null);
  const summaryRef = useRef(null);
  const fileInputRef = useRef(null);
  const uploadScrollRef = useRef(null);

  const T = theme === "dark" ? DARK : LIGHT;
  // Desktop only: when the sidebar is closed, keep a slim icon rail visible
  const collapsed = !isMobile && !sidebarOpen;

  const setThemeMode = (m) => {
    setTheme(m);
    try { localStorage.setItem("docchat_theme", m); } catch {}
  };

  // Watch screen size: drawer on phones, normal column on desktop
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e) => {
      setIsMobile(e.matches);
      setSidebarOpen(!e.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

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

  // Uploads immediately as soon as a file is chosen or dropped
  const startUpload = async (f) => {
    if (!f || loading) return;
    const isPdf = f.type === "application/pdf" || f.name?.toLowerCase().endsWith(".pdf");
    if (!isPdf) { setError("Only PDF files are allowed."); return; }

    setFile(f);
    setResult(null); setSummary(null); setMessages([]);
    setLoading(true); setError(null);

    const formData = new FormData();
    formData.append("pdf", f);
    try {
      const res = await api("/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setResult(data); setActiveDocId(data.documentId);
      fetchDocuments();
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    startUpload(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (loading) return;
    startUpload(e.dataTransfer.files?.[0]);
  };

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
    { id: "upload", icon: "file-up", label: "Upload & Summary" },
    { id: "chat", icon: "message-circle", label: "Chat" },
    { id: "writer", icon: "pen-line", label: "AI Writer" },
  ];
  const activeToolInfo = tools.find(t => t.id === activeTool);

  const features = [
    { icon: "file-text", title: "Get an instant AI summary", desc: "Extract key insights and major takeaways in seconds." },
    { icon: "message-circle", title: "Chat and ask questions", desc: "Ask anything and get answers grounded in your document." },
    { icon: "pen-line", title: "Generate emails, notes & essays", desc: "Draft summaries, briefs, and reports from your content." },
  ];

  // ---------- shared styles ----------
  const inp = {
    width: "100%", padding: "12px 16px", borderRadius: 12,
    border: `1.5px solid ${T.border}`, backgroundColor: T.surface,
    color: T.text, fontSize: 14, outline: "none",
    boxSizing: "border-box", fontFamily: "'Segoe UI', system-ui, sans-serif",
    colorScheme: theme,
  };

  const gradBtn = (disabled, big) => ({
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
    padding: big ? "14px 30px" : "11px 24px", borderRadius: 999,
    border: "none", fontWeight: 600, fontSize: big ? 15 : 14,
    cursor: disabled ? "not-allowed" : "pointer",
    background: disabled ? T.surfaceAlt : GRAD,
    color: disabled ? T.dim : "#fff",
    boxShadow: disabled ? "none" : T.glow,
    transition: "all 0.2s",
  });

  const card = {
    backgroundColor: T.surface, border: `1.5px solid ${T.border}`,
    borderRadius: 20, boxShadow: T.shadow,
  };

  const pageWrap = {
    padding: "clamp(16px, 4vw, 36px) clamp(16px, 5vw, 48px)",
    width: "100%", maxWidth: 940, boxSizing: "border-box",
  };

  const fieldLabel = {
    display: "block", marginBottom: 8, fontSize: 12, color: T.muted,
    fontWeight: 600, letterSpacing: "0.6px",
  };

  return (
    <div style={{
      display: "flex", height: "100dvh", width: "100%",
      background: T.appBg, color: T.text, colorScheme: theme,
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      overflow: "hidden", margin: 0, padding: 0,
    }}>
      <style>{`
        html, body, #root {
          margin: 0; padding: 0; width: 100%; height: 100%;
          max-width: none; overflow: hidden;
        }
        body { display: block; }
        @keyframes dc-spin { to { transform: rotate(360deg); } }
        .dc-spin { animation: dc-spin 0.9s linear infinite; }
        button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, label:focus-within {
          outline: 2px solid #8b5cf6; outline-offset: 2px;
        }
        ::placeholder { color: ${T.dim}; opacity: 1; }
      `}</style>

      {/* Dark overlay behind the drawer on phones */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 999, backgroundColor: "rgba(5,10,25,0.55)" }}
        />
      )}

      {/* SIDEBAR */}
      <div style={isMobile ? {
        position: "fixed", top: 0, left: 0, bottom: 0,
        width: "min(82vw, 300px)", zIndex: 1000,
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
        transition: "transform 0.25s ease",
        backgroundColor: T.sidebar,
        borderRight: `1.5px solid ${T.border}`,
        display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden",
        boxShadow: sidebarOpen ? "4px 0 24px rgba(0,0,0,0.3)" : "none",
      } : {
        width: sidebarOpen ? "clamp(220px, 24vw, 272px)" : "72px",
        minWidth: sidebarOpen ? "clamp(220px, 24vw, 272px)" : "72px",
        backgroundColor: T.sidebar,
        borderRight: `1.5px solid ${T.border}`,
        display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden",
        transition: "width 0.25s ease, min-width 0.25s ease",
        flexShrink: 0,
      }}>

        {/* Logo */}
        <div style={{
          padding: collapsed ? "16px 0" : "16px 18px", display: "flex", alignItems: "center", gap: 8,
          justifyContent: collapsed ? "center" : "flex-start",
          minHeight: 72, overflow: "hidden",
        }}>
          <img src="/logo.png" alt="DocChat" style={{
            width: collapsed ? 40 : isMobile ? 56 : 72, height: collapsed ? 40 : isMobile ? 56 : 72,
            objectFit: "contain", flexShrink: 0,
            filter: "drop-shadow(0 2px 8px rgba(99,102,241,0.35))",
          }} />
          <div style={{ overflow: "hidden", display: collapsed ? "none" : "block" }}>
            <div style={{
              fontSize: isMobile ? 22 : 26, fontWeight: 800, letterSpacing: "-0.5px",
              color: T.text, lineHeight: 1.1, whiteSpace: "nowrap",
            }}>DocChat</div>
            <div style={{ fontSize: 11, color: T.muted, marginTop: 2, whiteSpace: "nowrap" }}>
              AI Document Assistant
            </div>
          </div>
        </div>

        <div style={{ height: 1, backgroundColor: T.border, margin: "0 18px" }} />

        {/* New Chat */}
        <div style={{ padding: collapsed ? "16px 12px 8px" : "16px 18px 8px" }}>
          <button title="New Chat" aria-label="New Chat" onClick={() => {
            setResult(null); setActiveDocId(null); setMessages([]);
            setSummary(null); setError(null); setFile(null);
            setActiveTool("upload");
            closeOnMobile();
          }} style={{
            width: "100%", padding: "11px 12px", borderRadius: 999, border: "none",
            background: GRAD, color: "#fff", cursor: "pointer", fontSize: 14,
            fontWeight: 600, display: "flex", alignItems: "center",
            justifyContent: "center", gap: 8, whiteSpace: "nowrap",
            boxShadow: T.glow,
          }}>
            <Ico name="plus" size={18} stroke={2.2} /> {!collapsed && "New Chat"}
          </button>
        </div>

        {/* Tools */}
        <div style={{ padding: collapsed ? "10px 12px 6px" : "10px 18px 6px" }}>
          <div style={{
            fontSize: 11, color: T.dim, fontWeight: 600, letterSpacing: "1px", marginBottom: 10,
            display: collapsed ? "none" : "block",
          }}>
            TOOLS
          </div>
          {tools.map(tool => {
            const active = activeTool === tool.id;
            return (
              <button key={tool.id} title={tool.label} aria-label={tool.label}
                onClick={() => { setActiveTool(tool.id); closeOnMobile(); }} style={{
                width: "100%", display: "flex", alignItems: "center", gap: 12,
                justifyContent: collapsed ? "center" : "flex-start",
                padding: collapsed ? "11px 0" : "11px 14px", borderRadius: 12, marginBottom: 8,
                textAlign: "left", cursor: "pointer", fontSize: 14,
                fontWeight: active ? 600 : 500,
                color: active ? T.text : T.muted,
                border: active ? "1.5px solid transparent" : `1.5px solid ${T.border}`,
                background: active
                  ? `linear-gradient(${T.surface}, ${T.surface}) padding-box, ${RING} border-box`
                  : T.surface,
                transition: "all 0.15s",
              }}>
                <Ico name={tool.icon} size={20} style={{ color: active ? T.accent : T.muted }} />
                {!collapsed && <span style={{ whiteSpace: "nowrap" }}>{tool.label}</span>}
                {active && !collapsed && (
                  <span style={{
                    marginLeft: "auto", width: 8, height: 8, borderRadius: "50%",
                    background: "#22d3ee", boxShadow: "0 0 8px #22d3ee",
                  }} />
                )}
              </button>
            );
          })}
        </div>

        <div style={{ height: 1, backgroundColor: T.border, margin: "6px 18px" }} />

        {/* Documents */}
        <div style={{ flex: 1, overflowY: "auto", padding: "10px 18px", display: collapsed ? "none" : "block" }}>
          <div style={{ fontSize: 11, color: T.dim, fontWeight: 600, letterSpacing: "1px", marginBottom: 10 }}>
            DOCUMENTS
          </div>
          {documents.length === 0 ? (
            <div style={{ padding: 16, color: T.dim, fontSize: 13, textAlign: "center" }}>
              No documents yet
            </div>
          ) : (
            documents.map(doc => (
              <div key={doc.id} className="doc-menu" style={{ position: "relative", marginBottom: 4 }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "9px 8px", borderRadius: 10,
                  backgroundColor: activeDocId === doc.id ? T.accentSoft : "transparent",
                  transition: "all 0.15s",
                }}>
                  <Ico name="file-text" size={26} stroke={1.5} style={{ color: T.pdf }} />
                  <div onClick={() => handleOpenInChat(doc)} style={{
                    flex: 1, minWidth: 0, cursor: "pointer",
                  }}>
                    <div style={{
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      fontSize: 13, fontWeight: 500,
                      color: activeDocId === doc.id ? T.text : T.muted,
                    }}>{doc.filename}</div>
                    {doc.created_at && (
                      <div style={{ fontSize: 11, color: T.dim, marginTop: 2 }}>
                        {new Date(doc.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                      </div>
                    )}
                  </div>
                  <button
                    className="doc-menu"
                    aria-label="Document options"
                    onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === doc.id ? null : doc.id); }}
                    style={{
                      background: "none", border: "none", cursor: "pointer",
                      color: T.muted, padding: 4, borderRadius: 6, flexShrink: 0,
                      display: "flex", alignItems: "center",
                    }}
                  ><Ico name="more" size={20} stroke={2.4} /></button>
                </div>

                {openMenuId === doc.id && (
                  <div className="doc-menu" style={{
                    position: "absolute", right: 4, top: 42, zIndex: 999,
                    backgroundColor: T.surface, border: `1.5px solid ${T.border}`,
                    borderRadius: 12, boxShadow: T.shadow,
                    minWidth: 170, overflow: "hidden",
                  }}>
                    {[
                      { icon: "message-circle", label: "Open in Chat", action: () => handleOpenInChat(doc) },
                      { icon: "refresh", label: "Re-upload", action: () => handleReupload() },
                    ].map(item => (
                      <button key={item.label} onClick={item.action} style={{
                        width: "100%", padding: "10px 14px", border: "none",
                        backgroundColor: "transparent", color: T.text,
                        cursor: "pointer", fontSize: 13, textAlign: "left",
                        display: "flex", alignItems: "center", gap: 10,
                      }}
                        onMouseOver={e => e.currentTarget.style.backgroundColor = T.surfaceHover}
                        onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                      ><Ico name={item.icon} size={16} /> {item.label}</button>
                    ))}
                    <div style={{ height: 1, backgroundColor: T.border }} />
                    <button onClick={() => handleDelete(doc.id)} style={{
                      width: "100%", padding: "10px 14px", border: "none",
                      backgroundColor: "transparent", color: T.error,
                      cursor: "pointer", fontSize: 13, textAlign: "left",
                      display: "flex", alignItems: "center", gap: 10,
                    }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = T.errorBg}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = "transparent"}
                    ><Ico name="trash" size={16} /> Delete</button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div style={{
          padding: "14px 18px", borderTop: `1px solid ${T.border}`,
          fontSize: 12, color: T.dim,
          display: collapsed ? "none" : "block",
        }}>
          DocChat v1.0
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        height: "100dvh", overflow: "hidden", minWidth: 0,
      }}>

        {/* Top bar */}
        <div style={{
          padding: "0 16px", height: 58,
          display: "flex", alignItems: "center",
          borderBottom: `1.5px solid ${T.border}`,
          backgroundColor: T.topbar, flexShrink: 0,
          backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
          gap: 12,
        }}>
          <button
            onClick={() => setSidebarOpen(o => !o)}
            aria-label="Toggle sidebar"
            style={{
              background: T.surface, border: `1.5px solid ${T.border}`,
              cursor: "pointer", width: 36, height: 36, borderRadius: 10,
              flexShrink: 0, color: T.muted,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <Ico name="panel-left" size={18} />
          </button>

          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "7px 14px", borderRadius: 10,
            background: T.surface, border: `1.5px solid ${T.border}`,
            fontSize: 14, fontWeight: 600, color: T.text, whiteSpace: "nowrap",
          }}>
            <Ico name={activeToolInfo.icon} size={17} style={{ color: T.accent }} />
            {activeToolInfo.label}
          </div>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            {result && !isMobile && (
              <div style={{
                display: "flex", alignItems: "center", gap: 6,
                fontSize: 12, color: T.accent, background: T.accentSoft,
                padding: "5px 12px", borderRadius: 999, fontWeight: 600,
                whiteSpace: "nowrap", overflow: "hidden", minWidth: 0, maxWidth: 220,
              }}>
                <Ico name="file-text" size={14} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{result.filename}</span>
              </div>
            )}

            {/* Light / night toggle */}
            <div role="group" aria-label="Color theme" style={{
              display: "flex", padding: 3, borderRadius: 999, flexShrink: 0,
              border: `1.5px solid ${T.border}`, background: T.surface,
            }}>
              {["dark", "light"].map(m => (
                <button
                  key={m}
                  onClick={() => setThemeMode(m)}
                  aria-label={m === "dark" ? "Night mode" : "Light mode"}
                  aria-pressed={theme === m}
                  style={{
                    width: 32, height: 28, borderRadius: 999, border: "none",
                    cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                    background: theme === m ? T.accentSoft : "transparent",
                    color: theme === m ? T.accent : T.dim,
                    transition: "all 0.15s",
                  }}
                >
                  <Ico name={m === "dark" ? "moon" : "sun"} size={16} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            margin: "14px 16px 0", padding: "11px 16px",
            backgroundColor: T.errorBg, border: `1px solid ${T.error}`,
            borderRadius: 12, color: T.error, fontSize: 13, flexShrink: 0,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <Ico name="alert" size={18} />
            <span style={{ wordBreak: "break-word" }}>{error}</span>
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
            <div style={pageWrap}>

              <div style={{ textAlign: "center", marginBottom: 26 }}>
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
                  padding: "6px 14px", borderRadius: 999, marginBottom: 18,
                  background: T.surface, border: `1.5px solid ${T.border}`,
                  color: T.accent, fontSize: 12, fontWeight: 600, letterSpacing: "0.5px",
                }}>
                  <Ico name="sparkles" size={14} /> AI-POWERED DOCUMENT INTELLIGENCE
                </div>
                <h1 style={{
                  fontSize: "clamp(26px, 5vw, 42px)", fontWeight: 800,
                  margin: "0 0 10px", color: T.text, lineHeight: 1.15, letterSpacing: "-0.5px",
                }}>
                  Understand any document instantly
                </h1>
                <p style={{ color: T.muted, fontSize: "clamp(14px, 2vw, 17px)", margin: 0 }}>
                  Upload a PDF — summarize it, chat with it, write from it
                </p>
              </div>

              {/* Tool tabs */}
              <div style={{
                display: "flex", gap: 4, justifyContent: "center",
                background: T.surface, padding: 6, borderRadius: 999,
                border: `1.5px solid ${T.border}`,
                width: "fit-content", maxWidth: "100%", boxSizing: "border-box",
                margin: "0 auto 28px", flexWrap: "wrap",
              }}>
                {tools.map(tool => {
                  const active = activeTool === tool.id;
                  return (
                    <button key={tool.id} onClick={() => setActiveTool(tool.id)} style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "9px clamp(12px, 2vw, 20px)", borderRadius: 999, border: "none",
                      background: active ? GRAD : "transparent",
                      color: active ? "#fff" : T.muted,
                      boxShadow: active ? T.glow : "none",
                      cursor: "pointer", fontSize: "clamp(12px, 1.6vw, 14px)",
                      fontWeight: 600, transition: "all 0.2s", whiteSpace: "nowrap",
                    }}>
                      <Ico name={tool.icon} size={17} /> {tool.label}
                    </button>
                  );
                })}
              </div>

              {/* Drop zone + features */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: 18, marginBottom: 8,
              }}>
                <label
                  htmlFor="fileInput"
                  onDragOver={(e) => { e.preventDefault(); if (!loading) setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  style={{
                    display: "flex", flexDirection: "column",
                    alignItems: "center", justifyContent: "center",
                    border: `2px dashed ${dragOver ? T.accent : T.dropBorder}`,
                    borderRadius: 20, padding: "clamp(22px, 4vw, 32px) 20px",
                    textAlign: "center", boxSizing: "border-box",
                    cursor: loading ? "progress" : "pointer",
                    backgroundColor: dragOver ? T.accentSoft : T.surface,
                    boxShadow: T.shadow, transition: "all 0.2s", minHeight: 300,
                  }}
                >
                  <FolderArt />
                  <div style={{ fontSize: 16, fontWeight: 700, color: T.text, marginTop: 4 }}>
                    {loading ? "Uploading & embedding…" : "Drop a file here"}
                  </div>
                  <div style={{
                    fontSize: 13, color: T.muted, margin: "4px 0 14px",
                    maxWidth: "100%", wordBreak: "break-word",
                  }}>
                    {loading && file ? file.name : "or click to browse"}
                  </div>
                  <span style={{
                    ...gradBtn(loading, false), padding: "10px 24px", fontSize: 14,
                  }}>
                    {loading
                      ? <><Ico name="loader" size={16} className="dc-spin" /> Please wait</>
                      : <>Upload File <Ico name="upload" size={16} /></>}
                  </span>
                  <div style={{ fontSize: 12, color: T.dim, marginTop: 14 }}>
                    PDF files only
                  </div>
                </label>
                <input
                  type="file" accept=".pdf,application/pdf"
                  onChange={handleFileChange} id="fileInput" ref={fileInputRef}
                  disabled={loading} style={{ display: "none" }}
                />

                <div style={{
                  ...card, padding: "clamp(18px, 3vw, 26px) 24px", boxSizing: "border-box",
                  display: "flex", flexDirection: "column", justifyContent: "center",
                }}>
                  <p style={{ color: T.text, margin: "0 0 18px", fontSize: 16, fontWeight: 700 }}>
                    With DocChat you can:
                  </p>
                  {features.map((f, idx) => (
                    <div key={f.title} style={{
                      display: "flex", gap: 14, alignItems: "flex-start",
                      marginBottom: idx === features.length - 1 ? 0 : 18,
                    }}>
                      <div style={{
                        width: 42, height: 42, borderRadius: 12, flexShrink: 0,
                        background: T.accentSoft, color: T.accent,
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        <Ico name={f.icon} size={22} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{f.title}</div>
                        <div style={{ fontSize: 12.5, color: T.muted, marginTop: 3, lineHeight: 1.5 }}>{f.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ready card */}
              {result && (
                <div style={{
                  ...card, padding: "13px 16px", marginTop: 18,
                  fontSize: 13, display: "flex", alignItems: "center",
                  gap: 12, flexWrap: "wrap", borderColor: T.accent,
                }}>
                  <Ico name="check-circle" size={22} style={{ color: T.success }} />
                  <div style={{ flex: 1, minWidth: 120 }}>
                    <strong style={{ color: T.text, wordBreak: "break-word" }}>{result.filename}</strong>
                    <span style={{ color: T.muted, marginLeft: 8 }}>
                      {result.pageCount ? `${result.pageCount} pages · ` : ""}Ready
                    </span>
                  </div>
                  <button onClick={() => setActiveTool("chat")} style={{
                    ...gradBtn(false, false), padding: "8px 16px", fontSize: 13,
                  }}>
                    Chat now <Ico name="arrow-right" size={15} />
                  </button>
                </div>
              )}

              {/* Process & Summarize */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 26 }}>
                <button
                  onClick={handleSummarize}
                  disabled={!result || summarizing || loading}
                  style={gradBtn(!result || summarizing || loading, true)}
                >
                  <Ico name={summarizing ? "loader" : "sparkles"} size={18} className={summarizing ? "dc-spin" : undefined} />
                  {summarizing ? "Summarizing…" : "Process & Summarize Document"}
                </button>
                {!result && !loading && (
                  <div style={{ fontSize: 12, color: T.dim, marginTop: 10 }}>
                    Upload a PDF first, or pick one from the sidebar.
                  </div>
                )}
              </div>

              {/* Summary auto-scrolls here */}
              {summary && (
                <div ref={summaryRef} style={{
                  ...card, marginTop: 28, padding: 24,
                  borderLeft: `4px solid ${T.accent}`,
                }}>
                  <h3 style={{
                    margin: "0 0 14px", color: T.accent, fontSize: 15, fontWeight: 700,
                    display: "flex", alignItems: "center", gap: 8,
                  }}>
                    <Ico name="sparkles" size={17} /> Document Summary
                  </h3>
                  <div style={{
                    wordBreak: "break-word", fontSize: 14, lineHeight: 1.8, color: T.text,
                  }}>
                    {renderSummary(summary, T)}
                  </div>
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
                  alignItems: "center", justifyContent: "center", color: T.muted,
                  padding: 20,
                }}>
                  <div style={{
                    width: 72, height: 72, borderRadius: 20, marginBottom: 16,
                    background: T.accentSoft, color: T.accent,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <Ico name="file-up" size={34} stroke={1.6} />
                  </div>
                  <p style={{ fontSize: 15, marginBottom: 14, fontWeight: 600, textAlign: "center", color: T.text }}>
                    No document selected
                  </p>
                  <button onClick={() => setActiveTool("upload")} style={gradBtn(false, false)}>
                    Upload a PDF <Ico name="arrow-right" size={16} />
                  </button>
                </div>
              ) : (
                <>
                  <div style={{
                    flex: 1, overflowY: "auto", padding: "20px 16px",
                    display: "flex", flexDirection: "column",
                    WebkitOverflowScrolling: "touch",
                  }}>
                    <div style={{ maxWidth: 780, width: "100%", margin: "0 auto" }}>
                      {messages.length === 0 && (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 40, color: T.muted }}>
                          <img src="/logo.png" alt="logo" style={{ width: 60, height: 60, objectFit: "contain", marginBottom: 14 }} />
                          <p style={{ fontSize: 16, fontWeight: 600, color: T.text, textAlign: "center", wordBreak: "break-word", margin: 0 }}>
                            Ask anything about <span style={{ color: T.accent }}>{result.filename}</span>
                          </p>
                          <div style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap", justifyContent: "center" }}>
                            {["Summarize this document", "What are the key points?", "Explain the main topic"].map(q => (
                              <button key={q} onClick={() => setQuestion(q)} style={{
                                padding: "9px 16px", borderRadius: 999,
                                border: `1.5px solid ${T.border}`,
                                background: T.surface, color: T.muted,
                                cursor: "pointer", fontSize: 13, fontWeight: 500,
                              }}>{q}</button>
                            ))}
                          </div>
                        </div>
                      )}
                      {messages.map((msg, i) => (
                        <div key={i} style={{
                          marginBottom: 16, display: "flex",
                          justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                          gap: 8, alignItems: "flex-end",
                        }}>
                          {msg.role === "assistant" && (
                            <img src="/logo.png" alt="AI" style={{
                              width: 28, height: 28, borderRadius: "50%",
                              objectFit: "contain", border: `1px solid ${T.border}`,
                              flexShrink: 0, background: T.surface, padding: 2,
                            }} />
                          )}
                          <div style={{
                            maxWidth: isMobile ? "85%" : "72%", padding: "12px 16px",
                            borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                            background: msg.role === "user" ? GRAD : T.surface,
                            border: msg.role === "assistant" ? `1.5px solid ${T.border}` : "none",
                            fontSize: 14, lineHeight: 1.7, whiteSpace: "pre-wrap",
                            color: msg.role === "user" ? "#fff" : T.text,
                            boxShadow: T.shadow, wordBreak: "break-word",
                          }}>
                            {msg.content}
                          </div>
                          {msg.role === "user" && (
                            <div style={{
                              width: 28, height: 28, borderRadius: "50%",
                              background: GRAD,
                              display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: 11, flexShrink: 0, color: "#fff", fontWeight: 700,
                            }}>U</div>
                          )}
                        </div>
                      ))}
                      {chatLoading && (
                        <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginBottom: 16 }}>
                          <img src="/logo.png" alt="AI" style={{
                            width: 28, height: 28, borderRadius: "50%",
                            objectFit: "contain", border: `1px solid ${T.border}`,
                            background: T.surface, padding: 2,
                          }} />
                          <div style={{
                            padding: "12px 16px", borderRadius: "18px 18px 18px 4px",
                            background: T.surface, border: `1.5px solid ${T.border}`,
                            color: T.muted, fontSize: 14,
                            display: "flex", alignItems: "center", gap: 8,
                          }}>
                            <Ico name="loader" size={15} className="dc-spin" /> Thinking…
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>
                  </div>

                  {/* Chat input */}
                  <div style={{
                    padding: "12px 16px",
                    borderTop: `1.5px solid ${T.border}`,
                    backgroundColor: T.topbar, flexShrink: 0,
                  }}>
                    <div style={{ maxWidth: 780, margin: "0 auto", display: "flex", gap: 8 }}>
                      <input
                        type="text" value={question}
                        onChange={e => setQuestion(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={`Ask about ${result.filename}...`}
                        disabled={chatLoading}
                        style={{ ...inp, borderRadius: 999, padding: "13px 20px", minWidth: 0 }}
                      />
                      <button
                        onClick={handleChat}
                        disabled={chatLoading || !question.trim()}
                        aria-label="Send message"
                        style={{ ...gradBtn(chatLoading || !question.trim(), false), flexShrink: 0, padding: "12px 20px" }}
                      >
                        {isMobile ? <Ico name="send" size={18} /> : <>Send <Ico name="send" size={16} /></>}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* WRITER TAB */}
          {activeTool === "writer" && (
            <div style={pageWrap}>
              <h2 style={{ margin: "0 0 6px", fontSize: "clamp(20px, 3vw, 26px)", fontWeight: 800, color: T.text }}>
                AI Writer
              </h2>
              <p style={{ margin: "0 0 24px", color: T.muted, fontSize: 14 }}>
                Generate emails, essays, notes — optionally grounded in your documents
              </p>

              <div style={{ ...card, padding: "clamp(16px, 3vw, 26px)" }}>
                <div style={{ marginBottom: 20 }}>
                  <label style={fieldLabel}>REFERENCE A PDF (OPTIONAL)</label>
                  <select value={writerDocId} onChange={e => setWriterDocId(e.target.value)} style={inp}>
                    <option value="">No PDF — write from scratch</option>
                    {documents.map(doc => (
                      <option key={doc.id} value={doc.id}>{doc.filename}</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <label style={fieldLabel}>WHAT DO YOU WANT TO WRITE?</label>
                  <textarea
                    value={instructions}
                    onChange={e => setInstructions(e.target.value)}
                    placeholder="e.g. Write a summary email about this document for my professor..."
                    rows={5}
                    style={{ ...inp, resize: "vertical", lineHeight: 1.6, padding: "13px 16px" }}
                  />
                </div>

                <button
                  onClick={handleWrite}
                  disabled={writing || !instructions.trim()}
                  style={gradBtn(writing || !instructions.trim(), false)}
                >
                  <Ico name={writing ? "loader" : "pen-line"} size={17} className={writing ? "dc-spin" : undefined} />
                  {writing ? "Writing…" : "Generate"}
                </button>
              </div>

              {writtenContent && (
                <div style={{ marginTop: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <h3 style={{ margin: 0, color: T.accent, fontSize: 15, fontWeight: 700 }}>Generated Content</h3>
                    <button onClick={handleCopy} style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "7px 16px", borderRadius: 999,
                      border: `1.5px solid ${copied ? T.success : T.border}`,
                      background: T.surface, color: copied ? T.success : T.muted,
                      cursor: "pointer", fontSize: 13, fontWeight: 500,
                    }}>
                      <Ico name={copied ? "check" : "copy"} size={15} />
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div style={{
                    ...card, borderLeft: `4px solid ${T.accent}`, padding: 22,
                    fontSize: 14, lineHeight: 1.8, whiteSpace: "pre-wrap", color: T.text,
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