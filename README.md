\# AI Trivia Bot — Zero-Cost Local AI Trivia Engine



A Node.js trivia bot that generates unlimited questions on ANY topic using a local Ollama model. Zero API fees. No data leaves your machine.



\## Features

\- 5-question rounds with automatic scoring

\- Persistent leaderboard (`scores.json`)

\- Any topic: `/quiz space`, `/quiz 90s movies`, `/quiz chemistry`

\- 100% local AI via Ollama (`llama3.2`) — no cloud costs

\- Encrypted messaging layer via Alice\&Bot



\## Why this stands out

\- \*\*Zero API cost\*\*: Most AI bots bill per request. This one runs entirely on local hardware.

\- \*\*Privacy-first\*\*: Prompts and answers never leave the machine.

\- \*\*Plug-and-play\*\*: Swap `llama3.2` for any Ollama model.



\## Quick start

1\. Install Ollama and pull the model: `ollama pull llama3.2`

2\. Install dependencies: `npm install @jsr/alice-and-bot\_\_core express`

3\. Generate keys and conversation: `node setup.mjs`

4\. Start bot: `node bot.mjs`

5\. Start test client: `node human-chat.mjs`

6\. Type `/quiz space` in the client window.



\## Demo

\*(Add your 60-second video link here)\*

## Live Web Demo
Try it in your browser (free Render tier may take ~30s to wake up):
https://alice-trivia-bot-demo.onrender.com

## 60-Second Video Demo
Watch the local AI bot in action:
https://youtu.be/YOUR_VIDEO_ID

## GitHub Repository
https://github.com/akapambwe450-byte/alice-trivia-bot

