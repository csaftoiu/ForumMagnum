const { Client } = require("pg");
const { setTimeout: delay } = require("node:timers/promises");

const deadline = Date.now() + 15000;

async function waitForDatabase() {
  while (Date.now() < deadline) {
    const client = new Client({
      connectionString: process.env.PG_URL,
      connectionTimeoutMillis: 1000,
      query_timeout: 1000,
    });
    try {
      await client.connect();
      await client.query("SELECT 1");
      return;
    } catch {
      await delay(250);
    } finally {
      await client.end();
    }
  }
  process.exitCode = 1;
}

waitForDatabase().catch(() => { process.exitCode = 1; });
