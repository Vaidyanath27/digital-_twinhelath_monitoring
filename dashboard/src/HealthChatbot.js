import { useState, useEffect, useRef, useCallback } from "react";
import "./HealthChatbot.css";


// eslint-disable-next-line no-unused-vars
const SYSTEM_PROMPT = `You are HealthBot, an expert AI health analyst and medical information assistant.

STRICT RULES:
1. Keep every response to 2 to 3 lines only, short and clear.
2. Only give a longer answer if the user explicitly asks to explain more, elaborate, or extend.
3. Never use any special characters such as asterisks, hashes, dashes, bullet points, or markdown formatting of any kind.
4. Write in plain natural sentences only.
5. Always be accurate, empathetic, and easy to understand.
6. Never diagnose. Educate and inform only.`;

const QUICK_TOPICS = [
  { label: "Heart health",    icon: "❤️" },
  { label: "Sleep issues",    icon: "😴" },
  { label: "Nutrition tips",  icon: "🥗" },
  { label: "Anxiety & stress",icon: "🧠" },
  { label: "Back pain",       icon: "🦴" },
  { label: "Diabetes basics", icon: "💉" },
  { label: "Blood pressure",  icon: "🩸" },
  { label: "Headaches",       icon: "🤕" },
];

const HISTORY_KEY  = "healthbot_history";
const LASTQ_KEY    = "healthbot_last_question";
const INIT_MSG     = {
  role: "assistant",
  content: "Hello! I am HealthBot, your personal AI health analyst. Ask me anything about symptoms, nutrition, mental wellness, medications, or fitness.",
  id: "init",
  ts: Date.now(),
};

function cleanText(t) {
  return t.replace(/\*{1,3}/g,"").replace(/#{1,6}\s?/g,"").replace(/^[-•]\s/gm,"").trim();
}

function fmtTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
}
function fmtDate(ts) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate()-1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month:"short", day:"numeric" });
}

// Group messages by date
function groupByDate(msgs) {
  const groups = [];
  let lastDate = null;
  msgs.forEach(msg => {
    const d = fmtDate(msg.ts || Date.now());
    if (d !== lastDate) { groups.push({ type:"date", label:d, id:`date-${d}` }); lastDate = d; }
    groups.push(msg);
  });
  return groups;
}

const avatarStyle = {
  width:34, height:34, borderRadius:10,
  background:"linear-gradient(135deg,#34d399,#06b6d4)",
  display:"flex", alignItems:"center", justifyContent:"center",
  fontSize:16, flexShrink:0,
};

function TypingDots() {
  return (
    <div style={{ display:"flex", alignItems:"flex-end", gap:10 }}>
      <div style={avatarStyle}>🩺</div>
      <div style={{
        display:"flex", gap:6, alignItems:"center", padding:"14px 18px",
        borderRadius:"18px 18px 18px 4px",
        background:"rgba(255,255,255,0.05)",
        boxShadow:"inset 0 0 0 1px rgba(255,255,255,0.07)",
      }}>
        {[0,1,2].map(i=>(
          <div key={i} style={{
            width:7, height:7, borderRadius:"50%", background:"#34d399",
            animation:"hbDot 1.2s ease-in-out infinite",
            animationDelay:`${i*0.2}s`,
          }}/>
        ))}
      </div>
    </div>
  );
}

export default function HealthChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages]     = useState([INIT_MSG]);
  const [input, setInput]           = useState("");
  const [loading, setLoading]       = useState(false);
  const [lastQuestion, setLastQuestion] = useState(null);
  const [showLastQ, setShowLastQ]   = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);
  const [hoveredPill, setHoveredPill] = useState(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const chatRef   = useRef(null);
  const bottomRef = useRef(null);
  const inputRef  = useRef(null);
  const sweepTimer = useRef(null);

  // Load history on mount
  useEffect(() => {
    try {
      const h = localStorage.getItem(HISTORY_KEY);
      if (h) {
        const parsed = JSON.parse(h);
        if (parsed.length > 0) setMessages(parsed);
      }
      const lq = localStorage.getItem(LASTQ_KEY);
      if (lq) setLastQuestion(lq);
    } catch {}
  }, []);

  // Save history whenever messages change
  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(messages)); } catch {}
  }, [messages]);

  // Auto scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior:"smooth" });
  }, [messages, loading]);

  // Show scroll-to-top button
  const handleChatScroll = useCallback(() => {
    if (!chatRef.current) return;
    setShowScrollTop(chatRef.current.scrollTop > 200);
  }, []);

  // Light sweep trigger when typing starts
  const triggerSweep = () => {
    if (isSweeping) return;
    setIsSweeping(true);
    clearTimeout(sweepTimer.current);
    sweepTimer.current = setTimeout(() => setIsSweeping(false), 900);
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    triggerSweep();
  };

  const sendMessage = async (override) => {
    const q = (override || input).trim();
    if (!q || loading) return;
    const userMsg = { role:"user", content:q, id:Date.now(), ts:Date.now() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setLoading(true);
    setShowLastQ(false);
    try { localStorage.setItem(LASTQ_KEY, q); setLastQuestion(q); } catch {}

try {
  const res = await fetch("http://localhost:5000/chatbot", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: q,
    }),
  });

  const data = await res.json();

  const reply =
    data.reply || "Sorry, could not process that.";

  setMessages((p) => [
    ...p,
    {
      role: "assistant",
      content: reply,
      id: Date.now(),
      ts: Date.now(),
    },
  ]);
} catch {
  setMessages((p) => [
    ...p,
    {
      role: "assistant",
      content: "Connection error. Please try again.",
      id: Date.now(),
      ts: Date.now(),
    },
  ]);
} finally {
  setLoading(false);
  inputRef.current?.focus();
} };


  const clearHistory = () => {
    const fresh = [{ ...INIT_MSG, ts: Date.now() }];
    setMessages(fresh);
    try { localStorage.removeItem(HISTORY_KEY); localStorage.removeItem(LASTQ_KEY); } catch {}
    setLastQuestion(null);
    setShowLastQ(false);
  };

  const scrollToTop = () => chatRef.current?.scrollTo({ top:0, behavior:"smooth" });

  const canSend = !loading && input.trim().length > 0;
  const grouped = groupByDate(messages);

  const styles = {

  fab: {
    position: "fixed",
    bottom: "25px",
    right: "25px",
    width: "65px",
    height: "65px",
    borderRadius: "50%",
    background: "linear-gradient(135deg,#34d399,#06b6d4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    cursor: "pointer",
    boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
    zIndex: 9999
  },

  fullPage: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    background: "#07111f",
    zIndex: 9999,
    overflow: "auto"
  },

  closeBtn: {
    position: "absolute",
    top: "20px",
    right: "25px",
    fontSize: "26px",
    background: "transparent",
    border: "none",
    color: "white",
    cursor: "pointer",
    zIndex: 10000
  }

};


  return (
    <>
      {/* FLOATING ICON */}
    {!open && (
      <div style={styles.fab} onClick={() => setOpen(true)}>
        🩺
      </div>
    )}

    {/* FULL PAGE CHATBOT */}
    {open && (
      <div style={styles.fullPage}>

        {/* CLOSE BUTTON */}
        <button
          style={styles.closeBtn}
          onClick={() => setOpen(false)}
        >
          ✕
        </button>

        {/* ===== YOUR EXISTING UI STARTS ===== */}
     

      <div className="hb-root">
        <div className="hb-blob hb-blob1"/>
        <div className="hb-blob hb-blob2"/>
        <div className="hb-blob hb-blob3"/>

        <div className="hb-wrap">

          {/* ── HEADER ── */}
          <div className="hb-header">
            <div className="hb-header-left">
              <div className="hb-logo">🩺</div>
              <div>
                <div className="hb-title">HealthBot</div>
                <div className="hb-subtitle">AI Health Analysis Assistant</div>
              </div>
            </div>
            <div className="hb-header-actions">
              {lastQuestion && (
                <button className={`hb-hbtn hb-btn-last${showLastQ?" active":""}`} onClick={()=>setShowLastQ(v=>!v)}>
                  🕐 Last Q
                </button>
              )}
              <button className="hb-hbtn hb-btn-clear" onClick={clearHistory} title="Clear chat history">
                🗑 Clear
              </button>
            </div>
          </div>

          {/* ── LAST QUESTION BANNER ── */}
          {showLastQ && lastQuestion && (
            <div className="hb-banner">
              <div className="hb-banner-label">Your last question</div>
              <div className="hb-banner-row">
                <span className="hb-banner-text">"{lastQuestion}"</span>
                <div className="hb-banner-btns">
                  <button className="hb-btn-again" onClick={()=>sendMessage(lastQuestion)}>Ask Again</button>
                  <button className="hb-btn-close" onClick={()=>setShowLastQ(false)}>✕</button>
                </div>
              </div>
            </div>
          )}

          {/* ── CHAT ── */}
          <div className="hb-chat-outer">
            <div className="hb-chat" ref={chatRef} onScroll={handleChatScroll}>
              {grouped.map((item) => {
                if (item.type === "date") {
                  return (
                    <div key={item.id} className="hb-date-divider">
                      <span className="hb-date-label">{item.label}</span>
                    </div>
                  );
                }
                const isUser = item.role === "user";
                return (
                  <div key={item.id} className={`hb-msg ${isUser?"hb-msg-user":"hb-msg-bot"}`}>
                    {!isUser && <div style={avatarStyle}>🩺</div>}
                    <div style={{ display:"flex", flexDirection:"column", alignItems: isUser?"flex-end":"flex-start", gap:3 }}>
                      <div className={isUser?"hb-bubble-user":"hb-bubble-bot"}>
                        {cleanText(item.content)}
                      </div>
                      <div className="hb-msg-time">{fmtTime(item.ts||Date.now())}</div>
                    </div>
                  </div>
                );
              })}
              {loading && <TypingDots/>}
              <div ref={bottomRef}/>
            </div>

            {/* Scroll to top */}
            {showScrollTop && (
              <button className="hb-scroll-top" onClick={scrollToTop} title="Scroll to top">↑</button>
            )}
          </div>

          {/* ── QUICK TOPICS ── */}
          <div className="hb-topics">
            {QUICK_TOPICS.map(({label,icon})=>(
              <button
                key={label} className={`hb-pill ${hoveredPill === label ? "hb-pill-hovered" : ""}`}
                onClick={()=>sendMessage(label)} disabled={loading}
                onMouseEnter={()=>setHoveredPill(label)}
                onMouseLeave={()=>setHoveredPill(null)}
              >
                <span className="hb-pill-icon">{icon}</span>
                {label}
              </button>
            ))}
          </div>

          {/* ── INPUT AREA ── */}
          <div className="hb-input-wrap">

  <div className="hb-input-row">

    {/* INPUT BOX */}
    <div className={`hb-input-outer${inputFocused?" focused":""}${input.length>0?" has-text":""}`}>

      <div className={`hb-sweep-left${isSweeping?" active":""}`}></div>
      <div className={`hb-sweep-right${isSweeping?" active":""}`}></div>

      <div className="hb-input-inner">

        <textarea
          ref={inputRef}
          className="hb-input"
          value={input}
          rows={1}
          onChange={handleInputChange}
          onFocus={()=>setInputFocused(true)}
          onBlur={()=>setInputFocused(false)}
          onKeyDown={e=>{
            if(e.key==="Enter"&&!e.shiftKey){
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Ask any health question… (Shift+Enter for new line)"
          disabled={loading}
          style={{ overflow:"hidden" }}
          onInput={e=>{
            e.target.style.height="auto";
            e.target.style.height=Math.min(e.target.scrollHeight,140)+"px";
          }}
        />

        {input.length > 0 && (
          <span className={`hb-char${inputFocused?" lit":""}`}>
            {input.length}
          </span>
        )}

      </div>
    </div>

    {/* SEND BUTTON */}
    <button
      className={`hb-send ${canSend?"ready":"idle"}`}
      disabled={!canSend}
      onClick={(e)=>{
        const btn = e.currentTarget;
        const rect = btn.getBoundingClientRect();
        const r = document.createElement("span");
        r.className="hb-ripple";
        r.style.left=`${e.clientX-rect.left-6}px`;
        r.style.top=`${e.clientY-rect.top-6}px`;
        btn.appendChild(r);
        setTimeout(()=>r.remove(),600);
        sendMessage();
      }}
    >
      <span className="hb-send-icon">
        {loading ? "⏳" : "➤"}
      </span>
    </button>

  </div>

</div>

{/* Hint */}
<div className={`hb-hint ${(inputFocused||input.length>0)?"show":"hide"}`}>
  <div className="hb-hint-dot"/>
  <span className="hb-hint-txt">
    {input.length>0
      ? "Enter to send · Shift+Enter for new line"
      : "Start typing your health question…"}
  </span>
</div>

{/* Disclaimer */}
<p className="hb-disclaimer">
  HealthBot provides general health information only. Always consult a qualified healthcare professional for personal medical advice.
</p>

</div>   {/* hb-wrap end */}
</div>   {/* hb-root end */}

</div>  
)}       {/* close open condition */}

</>
);
}
