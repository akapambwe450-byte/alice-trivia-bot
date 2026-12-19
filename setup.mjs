import fs from "fs";
import { createIdentity, createConversation } from "@jsr/alice-and-bot__core";

const bot = JSON.parse(fs.readFileSync("bot-keys.json", "utf8"));
console.log("Bot public key:", bot.publicSignKey);

let human;
if (fs.existsSync("human-keys.json")) {
  human = JSON.parse(fs.readFileSync("human-keys.json", "utf8"));
  console.log("Using existing human identity");
} else {
  human = await createIdentity("Human Tester", "human_tester");
  fs.writeFileSync("human-keys.json", JSON.stringify(human, null, 2));
  console.log("Created human-keys.json");
}
console.log("Human public key:", human.publicSignKey);

const result = await createConversation(
  [bot.publicSignKey, human.publicSignKey],
  "Trivia Night",
  bot
);

if ("error" in result) {
  throw new Error("createConversation failed: " + result.error);
}

fs.writeFileSync(
  "conversation.json",
  JSON.stringify({ conversationId: result.conversationId }, null, 2)
);
console.log("Saved conversation.json. conversationId:", result.conversationId);