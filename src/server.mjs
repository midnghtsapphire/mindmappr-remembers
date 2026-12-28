import http from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MekoClient, localToken } from "./meko-client.mjs";
import { MindMapprRemembers } from "./agents.mjs";
import { llmFromEnv } from "./llm.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "..", "public");
const PORT = Number(process.env.PORT || 4180);
const HOST = process.env.HOST || "127.0.0.1";

const meko = new MekoClient({ token: await localToken() });
const app = new MindMapprRemembers(meko, { llm: llmFromEnv() });
let booted = null;
async function ensureBoot() {
  if (!booted) booted = app.boot().catch((e) => { booted = null; throw e; });
  return booted;
}

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 2_000_000) throw new Error("request too large");
    chunks.push(c);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (url.pathname === "/api/health") {
      try {
        const id = await ensureBoot();
        return json(res, 200, { ok: true, meko_url: meko.url, datapack: app.datapackName, datapack_id: id, writer: app.llm ? "model" : "extractive" });
      } catch (e) {
        return json(res, 503, { ok: false, error: e.message });
      }
    }
    if (url.pathname.startsWith("/api/")) await ensureBoot();
    if (req.method === "POST" && url.pathname === "/api/ask") {
      const b = await body(req);
      if (!b.question || !String(b.question).trim()) return json(res, 400, { error: "question is required" });
      return json(res, 200, await app.ask({ question: String(b.question).slice(0, 2000), sessionId: b.session_id }));
    }
    if (req.method === "POST" && url.pathname === "/api/notes") {
      const b = await body(req);
      if (!b.filename || !b.text) return json(res, 400, { error: "filename and text are required" });
      return json(res, 200, await app.addNote({ filename: String(b.filename), text: String(b.text) }));
    }
    if (req.method === "POST" && url.pathname === "/api/memory") {
      const b = await body(req);
      if (!b.text) return json(res, 400, { error: "text is required" });
      return json(res, 200, await app.remember({ text: String(b.text).slice(0, 4000), kind: b.kind || "fact", agent: b.agent_id || undefined }));
    }
    if (req.method === "GET" && url.pathname === "/api/memory") return json(res, 200, { memories: await app.listMemories() });
    if (req.method === "POST" && url.pathname === "/api/memory/promote") {
      const b = await body(req);
      return json(res, 200, await app.promote(String(b.id)));
    }
    if (req.method === "GET" && url.pathname === "/api/traces") return json(res, 200, { traces: app.listTraces() });
    if (req.method === "GET" && url.pathname.startsWith("/api/traces/")) {
      const doc = await app.explain(decodeURIComponent(url.pathname.slice("/api/traces/".length)));
      return doc ? json(res, 200, doc) : json(res, 404, { error: "decision not found" });
    }
    if (req.method === "GET" && url.pathname === "/api/audit") return json(res, 200, app.auditReport());

    let file = url.pathname === "/" ? "/index.html" : url.pathname;
    file = file.replace(/\.\./g, "");
    const data = await readFile(join(publicDir, file));
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch (e) {
    if (e.code === "ENOENT") {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found");
    }
    json(res, 500, { error: e.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MindMappr Remembers listening on http://${HOST}:${PORT} (Meko at ${meko.url})`);
});
