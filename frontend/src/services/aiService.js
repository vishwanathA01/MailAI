import { api, unwrap } from "./api.js";

export const aiService = {
  status: () => unwrap(api.get("/ai/status")),
  agents: () => unwrap(api.get("/ai/agents")),
  runs: (params) => unwrap(api.get("/ai/runs", { params })),
  classify: (emailId) => unwrap(api.post(`/ai/classify/${emailId}`)),
  summarize: (emailId) => unwrap(api.post(`/ai/summarize/${emailId}`)),
  summarizeThread: (threadId) => unwrap(api.post(`/ai/summarize-thread/${threadId}`)),
  reply: (emailId, body) => unwrap(api.post(`/ai/reply/${emailId}`, body)),
  compose: (body) => unwrap(api.post("/ai/compose", body)),
  tone: (text, tone) => unwrap(api.post("/ai/tone", { text, tone })),
  grammar: (text) => unwrap(api.post("/ai/grammar", { text })),
  analyze: (body) => unwrap(api.post("/ai/analyze", body)),
  securityScan: (text) => unwrap(api.post("/ai/security-scan", { text })),
  chat: (message, conversationId) => unwrap(api.post("/ai/chat", { message, conversationId })),
  suggestWorkflow: (description) => unwrap(api.post("/ai/suggest-workflow", { description })),
};

export const TONES = ["professional", "friendly", "concise", "formal", "empathetic", "persuasive", "casual"];
