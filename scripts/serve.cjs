const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { buildAll } = require("./build.cjs");

async function serve() {
  const builds = await buildAll();
  const files = new Set([
    "/docs/demo.html",
    "/docs/index.html",
    "/docs/source/presenter.js",
    "/docs/source/presenter.css",
    "/out/demo-data.js",
  ]);
  for (const { config, stats } of builds) {
    for (const asset of stats.assets)
      files.add("/out/" + config.name + "/" + asset.name);
  }
  const mime = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
  };
  const server = http.createServer((req, res) => {
    const name = req.url.split("?")[0];
    if (name === "/") {
      res.writeHead(302, { Location: "/docs/demo.html" }).end();
      return;
    }
    if (!files.has(name)) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(path.join(__dirname, "..", name), (err, content) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, {
        "Content-Type": mime[path.extname(name)] + "; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(content);
    });
  });
  server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => {
    console.log("Rspack demo  http://127.0.0.1:" + server.address().port + "/");
  });
}
serve().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
