import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createApp } from "../../src/server/app.mjs";

export async function createDemoHarness(reviewer, trainingRuns) {
  const directory = await mkdtemp(join(tmpdir(), "converge-api-test-"));
  const ledgerPath = join(directory, "ledger.json");
  let server;
  let baseUrl;

  async function start() {
    server = createApp({ ledgerPath, reviewer, trainingRuns });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  }

  async function stop() {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  }

  async function dispose() {
    try {
      await stop();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  try {
    await start();
  } catch (error) {
    await dispose();
    throw error;
  }

  return {
    ledgerPath,
    dispose,
    get baseUrl() {
      return baseUrl;
    },
    async restart() {
      await stop();
      await start();
    },
    async close() {
      await stop();
    },
    async request(path, body) {
      const options =
        body === undefined
          ? undefined
          : {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
            };
      const response = await fetch(new URL(path, baseUrl), options);
      return {
        status: response.status,
        headers: response.headers,
        data: await response.json(),
      };
    },
  };
}
