import express from "express";

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const OLLAMA_URL = "http://localhost:11434/api/chat";
const OLLAMA_MODEL = "llama3.2";

// Fallback questions used when Ollama isn't available (e.g. cloud demo)
const FALLBACK_QUESTIONS = {
  space: [
    {
      question: "What is the largest planet in our solar system?",
      options: ["Earth", "Saturn", "Jupiter", "Mars"],
      answer_index: 2,
      fun_fact: "Jupiter is so large that more than 1,300 Earths could fit inside it."
    },
    {
      question: "Which planet is known as the Red Planet?",
      options: ["Venus", "Mars", "Mercury", "Neptune"],
      answer_index: 1,
      fun_fact: "Mars looks red because of iron oxide (rust) on its surface."
    },
    {
      question: "How long does sunlight take to reach Earth?",
      options: ["About 8 minutes", "About 1 hour", "About 30 seconds", "About 2 days"],
      answer_index: 0,
      fun_fact: "Light travels about 93 million miles from the Sun to Earth in ~8 minutes 20 seconds."
    }
  ],
  general: [
    {
      question: "What is the capital of Japan?",
      options: ["Osaka", "Tokyo", "Kyoto", "Seoul"],
      answer_index: 1,
      fun_fact: "Tokyo was formerly known as Edo before being renamed in 1868."
    },
    {
      question: "Which element has the chemical symbol O?",
      options: ["Gold", "Osmium", "Oxygen", "Oganesson"],
      answer_index: 2,
      fun_fact: "Oxygen makes up about 21% of Earth's atmosphere."
    },
    {
      question: "Who painted the Mona Lisa?",
      options: ["Vincent van Gogh", "Pablo Picasso", "Leonardo da Vinci", "Michelangelo"],
      answer_index: 2,
      fun_fact: "Da Vinci began painting the Mona Lisa in 1503."
    }
  ]
};

async function tryOllama(topic) {
  const prompt =
    'Generate ONE trivia question about "' + topic + '". ' +
    'Return ONLY valid JSON: ' +
    '{"question":"...","options":["A","B","C","D"],"answer_index":0,"fun_fact":"..."}';

  const controller = new AbortController();
  const timeout = setTimeout(function () { controller.abort(); }, 8000);

  try {
    const resp = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [{ role: "user", content: prompt }],
        stream: false
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (!resp.ok) return null;
    const data = await resp.json();
    let raw = data.message.content.trim();
    const bt = String.fromCharCode(96);
    raw = raw.split(bt).join("").trim();
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    if (s !== -1 && e !== -1) raw = raw.slice(s, e + 1);
    return JSON.parse(raw);
  } catch (err) {
    clearTimeout(timeout);
    return null;
  }
}

app.get("/api/question", async function (req, res) {
  const topic = (req.query.topic || "general").toString().trim().toLowerCase();

  // 1. Try local Ollama first
  const aiQ = await tryOllama(topic);
  if (aiQ && aiQ.options && typeof aiQ.answer_index === "number") {
    res.json({ source: "ollama", question: aiQ });
    return;
  }

  // 2. Fallback to curated bank
  const bank = FALLBACK_QUESTIONS[topic] || FALLBACK_QUESTIONS.general;
  const pick = bank[Math.floor(Math.random() * bank.length)];
  res.json({ source: "demo-bank", question: pick });
});

app.get("/", function (req, res) {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>AI Trivia Bot — Live Demo</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }
  .card { background: #1e293b; padding: 28px; border-radius: 16px; width: 92%; max-width: 480px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
  h1 { margin-top: 0; font-size: 22px; }
  .row { display: flex; gap: 8px; margin-bottom: 16px; }
  input { flex: 1; padding: 10px; border-radius: 8px; border: 1px solid #334155; background: #0f172a; color: #fff; font-size: 15px; }
  button { padding: 10px 14px; border-radius: 8px; border: none; background: #38bdf8; color: #0f172a; font-weight: bold; cursor: pointer; }
  button:hover { background: #0ea5e9; }
  .opt { display: block; width: 100%; text-align: left; background: #334155; color: #f8fafc; margin: 8px 0; padding: 12px; border-radius: 8px; cursor: pointer; font-weight: normal; }
  .opt:hover { background: #475569; }
  .opt.correct { background: #16a34a; }
  .opt.wrong { background: #dc2626; }
  .meta { font-size: 12px; color: #94a3b8; margin-bottom: 12px; }
  .fact { margin-top: 14px; padding: 10px; background: #0f172a; border-left: 3px solid #38bdf8; border-radius: 6px; font-size: 14px; }
</style>
</head>
<body>
<div class="card">
  <h1>AI Trivia Bot</h1>
  <div class="row">
    <input id="topic" placeholder="Try: space or general" value="space" />
    <button onclick="loadQuestion()">Ask</button>
  </div>
  <div class="meta" id="meta">Loading...</div>
  <div id="question" style="font-size:17px; margin-bottom:10px;"></div>
  <div id="options"></div>
  <div id="fact" class="fact" style="display:none;"></div>
</div>
<script>
let current = null;
async function loadQuestion() {
  const topic = document.getElementById("topic").value || "general";
  document.getElementById("meta").innerText = "Generating question...";
  document.getElementById("question").innerText = "";
  document.getElementById("options").innerHTML = "";
  document.getElementById("fact").style.display = "none";

  const resp = await fetch("/api/question?topic=" + encodeURIComponent(topic));
  const data = await resp.json();
  current = data.question;

  document.getElementById("meta").innerText =
    "Source: " + (data.source === "ollama" ? "Local Ollama AI" : "Curated Demo Bank");
  document.getElementById("question").innerText = current.question;

  const container = document.getElementById("options");
  current.options.forEach(function (opt, idx) {
    const btn = document.createElement("button");
    btn.className = "opt";
    btn.innerText = String.fromCharCode(65 + idx) + ". " + opt;
    btn.onclick = function () { pickAnswer(idx, btn); };
    container.appendChild(btn);
  });
}

function pickAnswer(idx, btn) {
  const buttons = document.querySelectorAll(".opt");
  buttons.forEach(function (b) { b.disabled = true; });
  if (idx === current.answer_index) {
    btn.classList.add("correct");
  } else {
    btn.classList.add("wrong");
    buttons[current.answer_index].classList.add("correct");
  }
  const fact = document.getElementById("fact");
  fact.style.display = "block";
  fact.innerText = "Fun fact: " + (current.fun_fact || "");
}

loadQuestion();
</script>
</body>
</html>`);
});

app.listen(PORT, function () {
  console.log("Web demo running at http://localhost:" + PORT);
});