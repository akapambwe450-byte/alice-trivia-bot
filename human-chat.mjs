import fs from "fs";
import readline from "readline";
import * as alice from "@jsr/alice-and-bot__core";

const human = JSON.parse(fs.readFileSync("human-keys.json", "utf8"));
const bot = JSON.parse(fs.readFileSync("bot-keys.json", "utf8"));
const conv = JSON.parse(fs.readFileSync("conversation.json", "utf8"));
const conversationId = conv.conversationId;

const seen = new Set();
let isPolling = false;

function getSender(msg) {
  return msg.publicSignKey || msg.sender || msg.senderPublicSignKey || msg.author || "";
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

async function sendText(text) {
  await alice.sendMessage({
    conversation: conversationId,
    credentials: human,
    message: { type: "text", text: text },
  });
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log("Type a message and press Enter. Try: /quiz space");

rl.on("line", async function (line) {
  if (!line.trim()) return;
  try {
    await sendText(line.trim());
  } catch (e) {
    console.error("Send error:", e.message);
  }
});

async function poll() {
  if (isPolling) return;
  isPolling = true;

  try {
    const result = await alice.getDecryptedMessages({
      conversationId: conversationId,
      credentials: human,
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
      if (sender !== bot.publicSignKey) continue;

      const key = getMessageKey(msg, sender, text);
      if (seen.has(key)) continue;
      seen.add(key);

      console.log("\nBot:", text, "\n");
    }
  } catch (e) {
    console.error("Poll error:", e.message);
  } finally {
    isPolling = false;
  }
}

setInterval(poll, 2000);