import { createServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { forward } from "./api/site.mjs";

const port = Number(process.env.PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;

const server = createServer(async (incoming, outgoing) => {
  try {
    const { method, headers } = incoming;
    const body = method === "GET" || method === "HEAD" ? null : Readable.toWeb(incoming);
    const response = await forward(new Request(origin + incoming.url, { method, headers, body, duplex: "half" }));
    outgoing.statusCode = response.status;
    outgoing.setHeaders(response.headers);
    if (response.body) await pipeline(Readable.fromWeb(response.body), outgoing);
    else outgoing.end();
  } catch {
    outgoing.destroy();
  }
});

server.listen(port, "127.0.0.1", () => console.log(`Serving ${origin}`));
