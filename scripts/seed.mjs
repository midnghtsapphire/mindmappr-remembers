// Loads the sample notes into the Meko knowledge base.
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { MekoClient, localToken } from "../src/meko-client.mjs";
import { MindMapprRemembers } from "../src/agents.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2] || join(here, "..", "sample-notes");
const meko = new MekoClient({ token: await localToken() });
const app = new MindMapprRemembers(meko);
await app.boot();
for (const f of (await readdir(dir)).filter((f) => /\.(md|txt)$/i.test(f)).sort()) {
  const text = await readFile(join(dir, f), "utf8");
  const r = await app.addNote({ filename: f, text });
  console.log(`${r.already_uploaded ? "already there" : "indexed"}: ${f}`);
}
console.log(`Datapack ${app.datapackName} (${app.datapackId}) ready.`);
