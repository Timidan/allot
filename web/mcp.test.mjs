// Run with: node --test web/mcp.test.mjs. Uses no network: it never calls a tool that reaches Allot.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("an MCP client can list Allot's tools, and a bad bid comes back as an error", async () => {
  const dir = mkdtempSync(join(tmpdir(), "allot-mcp-"));
  const server = spawn(process.execPath, [fileURLToPath(new URL("./mcp.mjs", import.meta.url))], { env: { ...process.env, ALLOT_DIR: dir }, stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  const ask = async (id, method, params) => {
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    return JSON.parse((await lines.next()).value);
  };
  try {
    const hello = await ask(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
    assert.equal(hello.result.protocolVersion, "2025-06-18");
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`); // gets no reply
    const { tools } = (await ask(2, "tools/list")).result;
    assert.deepEqual(tools.map((t) => t.name), ["lots", "bid", "result", "list"]);
    const bad = (await ask(3, "tools/call", { name: "bid", arguments: { saleId: 10, shares: 0, price: 4 } })).result;
    assert.equal(bad.isError, true);
    assert.match(bad.content[0].text, /Usage: bid/);
    const untitled = (await ask(5, "tools/call", { name: "list", arguments: { file: join(dir, "none.png"), by: "x", rights: true } })).result;
    assert.match(untitled.content[0].text, /Missing: title/); // a listing can't be undone, so nothing runs without its required values
    assert.deepEqual(JSON.parse((await ask(4, "tools/call", { name: "result", arguments: {} })).result.content[0].text), { folder: dir, receipts: [] });
  } finally {
    server.kill();
    rmSync(dir, { recursive: true });
  }
});
