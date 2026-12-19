import fs from "fs";
import * as alice from "@jsr/alice-and-bot__core";

console.log("Available exports:", Object.keys(alice));

// Adjust function name if Step 2 shows a different name
const createIdentity = alice.createIdentity || alice.createAccount;

if (!createIdentity) {
  throw new Error("Could not find createIdentity in package exports");
}

const creds = await createIdentity("TriviaBot", "trivia_bot");
fs.writeFileSync("bot-keys.json", JSON.stringify(creds, null, 2));
console.log("Saved bot-keys.json. Public key:", creds.publicSignKey);