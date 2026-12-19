import fs from "fs";
import * as alice from "@jsr/alice-and-bot__core";

const bot = JSON.parse(fs.readFileSync("bot-keys.json", "utf8"));
const conv = JSON.parse(fs.readFileSync("conversation.json", "utf8"));
const conversationId = conv.conversationId;

const OLLAMA_URL = "http://localhost:11434/api/chat";
const OLLAMA_MODEL = "llama3.2";
const ROUND_LENGTH = 5;
const SCORES_FILE = "scores.json";

let game = null;
let isPolling = false;
const seen = new Set();

function loadScores() {
  if (!fs.existsSync(SCORES_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(SCORES_FILE, "utf8"));
  } catch (e) {
    return {};
  }
}

function saveScores(scores) {
  fs.writeFileSync(SCORES_FILE, JSON.stringify(scores, null, 2));
}

function addPoint(userKey, userName) {
  const scores = loadScores();
  if (!scores[userKey]) scores[userKey] = { name: userName, points: 0 };
  scores[userKey].name = userName;
  scores[userKey].points += 1;
  saveScores(scores);
}

function getSender(msg) {
  return msg.publicSignKey || msg.sender || msg.senderPublicSignKey || msg.author || "";
}

function getSenderName(msg, sender) {
  return msg.senderName || msg.userName || msg.name || (sender ? sender.slice(0, 8) : "Player");
}

function getText(msg) {
  if (typeof msg.text === "string") return msg.text;
  if (msg.content && typeof msg.content.text === "string") return msg.content.text;
  if (msg.message && typeof msg.message.text === "string") return msg.message.text;
  return "";
}

function getMessageKey(msg, sender, text) {
  const id = msg.id || msg.messageId || msg.createdAt || msg.sentAt || msg.timestamp;
  if (id !== undefined && id !== null && String(id).length > 0) {
    return String(id) + "|" + sender + "|" + text;
  }
  return sender + "|" + text;
}

async function generateQuestion(topic, avoidList) {
  const avoidText =
    avoidList && avoidList.length > 0
      ? " Do NOT repeat these questions: " + avoidList.join(" | ")
      : "";

  const prompt =
    'Generate ONE fresh trivia question about "' + topic + '".' +
    avoidText +
    ' Return ONLY valid JSON with no markdown and no extra text: ' +
    '{"question":"question text","options":["optA","optB","optC","optD"],"answer_index":0,"fun_fact":"short fact"}. ' +
    'Exactly 4 options, answer_index must be 0 to 3. Make it medium difficulty.';

  const resp = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false,
    }),
  });

  if (!resp.ok) {
    throw new Error("Ollama HTTP " + resp.status);
  }

  const data = await resp.json();
  let raw = data.message.content.trim();

  // Remove backticks safely without writing the backtick char
  const bt = String.fromCharCode(96);
  raw = raw.split(bt).join("").trim();

  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start !== -1 && end !== -1) {
    raw = raw.slice(start, end + 1);
  }

  return JSON.parse(raw);
}

async function sendText(text) {
  await alice.sendMessage({
    conversation: conversationId,
    credentials: bot,
    message: { type: "text", text: text },
  });
}

async function askNextQuestion() {
  if (!game) return;

  if (game.index >= game.total) {
    const finalMsg =
      "Round finished! You scored " +
      game.score +
      " out of " +
      game.total +
      " on " +
      game.topic +
      ".\n\nType /quiz " +
      game.topic +
      " to play again or /leaderboard to see total scores.";
    game = null;
    await sendText(finalMsg);
    return;
  }

  const qNumber = game.index + 1;
  await sendText("Generating question " + qNumber + " of " + game.total + "...");

  try {
    const q = await generateQuestion(game.topic, game.asked);
    game.asked.push(q.question);
    game.currentAnswer = q.answer_index;
    game.currentFunFact = q.fun_fact || "";
    game.index += 1;

    const options = q.options
      .map(function (o, i) {
        return String.fromCharCode(65 + i) + ". " + o;
      })
      .join("\n");

    await sendText(
      "Question " +
        qNumber +
        "/" +
        game.total +
        ": " +
        q.question +
        "\n\n" +
        options +
        "\n\nReply with A, B, C, or D."
    );
  } catch (e) {
    await sendText("Failed to generate question: " + e.message);
    game = null;
  }
}

async function handleHumanMessage(text, sender, senderName) {
  const t = text.trim();

  if (t === "/leaderboard") {
    const scores = loadScores();
    const keys = Object.keys(scores);
    if (keys.length === 0) {
      await sendText("No scores yet. Start a game with /quiz space");
      return;
    }
    keys.sort(function (a, b) {
      return scores[b].points - scores[a].points;
    });
    const lines = keys.map(function (k, i) {
      return i + 1 + ". " + scores[k].name + " - " + scores[k].points + " pts";
    });
    await sendText("Leaderboard:\n\n" + lines.join("\n"));
    return;
  }

  if (t.startsWith("/quiz")) {
    const topic = t.replace("/quiz", "").trim() || "general knowledge";
    game = {
      topic: topic,
      total: ROUND_LENGTH,
      index: 0,
      score: 0,
      asked: [],
      currentAnswer: null,
      currentFunFact: "",
    };
    await sendText(
      "Starting a " + ROUND_LENGTH + "-question trivia round on \"" + topic + "\"!"
    );
    await askNextQuestion();
    return;
  }

  const letter = t.toUpperCase();
  if (["A", "B", "C", "D"].indexOf(letter) !== -1) {
    if (!game || game.currentAnswer === null) {
      await sendText("No active question. Start a new round with /quiz <topic>.");
      return;
    }

    const chosen = letter.charCodeAt(0) - 65;
    const correct = chosen === game.currentAnswer;
    const answerLetter = String.fromCharCode(65 + game.currentAnswer);

    if (correct) {
      game.score += 1;
      addPoint(sender, senderName);
      await sendText(
        "Correct! Score: " +
          game.score +
          "/" +
          game.total +
          "\n\nFun fact: " +
          game.currentFunFact
      );
    } else {
      await sendText(
        "Wrong. The correct answer was " +
          answerLetter +
          ". Score: " +
          game.score +
          "/" +
          game.total +
          "\n\nFun fact: " +
          game.currentFunFact
      );
    }

    game.currentAnswer = null;
    game.currentFunFact = "";
    await askNextQuestion();
  }
}

async function poll() {
  if (isPolling) return;
  isPolling = true;

  try {
    const result = await alice.getDecryptedMessages({
      conversationId: conversationId,
      credentials: bot,
      limit: 20,
    });

    if (result && result.error) {
      throw new Error(result.error);
    }

    const messages = result.messages || [];

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const sender = getSender(msg);
      const text = getText(msg);

      if (!text) continue;
      if (sender === bot.publicSignKey) continue;

      const key = getMessageKey(msg, sender, text);
      if (seen.has(key)) continue;
      seen.add(key);

      const senderName = getSenderName(msg, sender);
      console.log("Human (" + senderName + "):", text);
      await handleHumanMessage(text, sender, senderName);
    }
  } catch (e) {
    console.error("Poll error:", e.message);
  } finally {
    isPolling = false;
  }
}

console.log("Trivia bot running. 5-question rounds enabled. Polling every 3 seconds...");
setInterval(poll, 3000);