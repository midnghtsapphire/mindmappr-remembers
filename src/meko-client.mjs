// Minimal MCP (Streamable HTTP) client for Meko.
// Works with a local Meko install (http://127.0.0.1:7777/mcp, token from `meko token`)
// or Meko Cloud (https://mcp.mekodata.ai/mcp, API key from Settings > API Keys).

export class MekoClient {
  constructor({ url, token, clientName = "mindmappr-remembers" } = {}) {
    this.url = url || process.env.MEKO_MCP_URL || "http://127.0.0.1:7777/mcp";
    this.token = token || process.env.MEKO_TOKEN || "";
    this.clientName = clientName;
    this.sessionId = null;
    this.nextId = 1;
    this.ready = null;
    this.calls = [];
  }

  async post(payload) {
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": "mindmappr-remembers/1.0",
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    if (this.sessionId) headers["Mcp-Session-Id"] = this.sessionId;
    const res = await fetch(this.url, { method: "POST", headers, body: JSON.stringify(payload) });
    const sid = res.headers.get("mcp-session-id");
    if (sid) this.sessionId = sid;
    const text = await res.text();
    if (!res.ok) throw new Error(`Meko HTTP ${res.status}: ${text.slice(0, 300)}`);
    if (!text.trim()) return null;
    if (/^(event:|data:)/m.test(text) && !text.trim().startsWith("{")) {
      const data = text.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim());
      return JSON.parse(data[data.length - 1]);
    }
    return JSON.parse(text);
  }

  async init() {
    if (!this.ready) {
      this.ready = (async () => {
        await this.post({
          jsonrpc: "2.0",
          id: this.nextId++,
          method: "initialize",
          params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: this.clientName, version: "1.0.0" } },
        });
        await this.post({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
      })().catch((err) => {
        this.ready = null;
        throw err;
      });
    }
    return this.ready;
  }

  async rpc(method, params) {
    await this.init();
    const reply = await this.post({ jsonrpc: "2.0", id: this.nextId++, method, params });
    if (reply && reply.error) throw new Error(`Meko ${method} error: ${JSON.stringify(reply.error).slice(0, 300)}`);
    return reply ? reply.result : null;
  }

  async listTools() {
    const result = await this.rpc("tools/list", {});
    return (result.tools || []).map((t) => t.name);
  }

  // Calls a Meko tool and unwraps its JSON payload. Records the call for the decision trace.
  async call(name, args = {}, trace = null) {
    const started = Date.now();
    let result;
    try {
      result = await this.rpc("tools/call", { name, arguments: args });
    } catch (err) {
      this.sessionId = null;
      this.ready = null;
      result = await this.rpc("tools/call", { name, arguments: args });
    }
    const ms = Date.now() - started;
    let payload = result;
    const text = result && result.content && result.content[0] && result.content[0].text;
    if (typeof text === "string") {
      try { payload = JSON.parse(text); } catch { payload = { text }; }
    } else if (result && result.structuredContent && typeof result.structuredContent.result === "string") {
      try { payload = JSON.parse(result.structuredContent.result); } catch { /* keep */ }
    }
    const isError = Boolean(result && result.isError) || Boolean(payload && payload.error);
    if (trace) trace.push({ tool: name, agent_id: args.agent_id || null, ms, ok: !isError, summary: summarize(name, payload) });
    if (isError) {
      const err = new Error(`Meko tool ${name} failed: ${JSON.stringify(payload).slice(0, 300)}`);
      err.payload = payload;
      throw err;
    }
    return payload;
  }
}

function summarize(name, payload) {
  if (!payload || typeof payload !== "object") return "";
  if (name === "context_search") {
    const r = payload.results || {};
    const kb = Array.isArray(r.knowledge_base) ? r.knowledge_base.length : 0;
    const mem = Array.isArray(r.memory) ? r.memory.length : 0;
    const conv = r.conversation && Array.isArray(r.conversation.hits) ? r.conversation.hits.length : 0;
    return `${kb} note passages, ${mem} memories, ${conv} past turns`;
  }
  if (name === "memory_add") return `saved ${(payload.results || []).length} memory`;
  if (name === "artifact_put") return payload.content_hash ? `artifact ${payload.content_hash.slice(0, 12)}` : "artifact stored";
  if (name === "conversation_create") return payload.id ? `conversation ${payload.id.slice(0, 8)}` : "";
  if (name === "conversation_add_message") return payload.status || "saved";
  return "";
}

export async function localToken() {
  if (process.env.MEKO_TOKEN) return process.env.MEKO_TOKEN;
  try {
    const { execFileSync } = await import("node:child_process");
    return execFileSync("meko", ["token"], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}
