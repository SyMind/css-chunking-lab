import { marked } from "marked";
import fs from "node:fs";
const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8");
const md = read("../part-01.md");
const nav = [
  "禁用按钮为什么变绿",
  "JS 和 CSS 的顺序",
  "全局 CSS 如何分包",
  "CSS Modules 如何减少请求",
  "从 strict 到 loose",
  "分包能解决到哪一步",
];
let idx = 0;
const body = marked
  .parse(md)
  .replace(/<h1>.*?<\/h1>\s*<p><strong>.*?<\/strong><\/p>/, "")
  .replace(
    /<h2>\d+\. (.*?)<\/h2>/g,
    (_, label) =>
      '<h2 id="s' + ++idx + '"><small>0' + idx + "</small>" + label + "</h2>",
  )
  .replaceAll("<table>", '<div class="table"><table>')
  .replaceAll("</table>", "</table></div>")
  .replace("<!-- split-demo -->", () => read("split.html"))
  .replace("<!-- runtime-demo -->", () => read("runtime.html"))
  .replace("<!-- scope-demo -->", () => read("scope.html"))
  .replace("<!-- mixed-demo -->", () => read("mixed.html"))
  .replace("<h3>实验与源码</h3>", '<h3 id="code">实验与源码</h3>');
if (idx !== nav.length) throw Error("unexpected heading count");
const toc = nav
  .map(
    (label, i) =>
      '<a href="#s' +
      (i + 1) +
      '"><span>0' +
      (i + 1) +
      "</span>" +
      label +
      "</a>",
  )
  .join("");
const { runs } = JSON.parse(read("../../results/rspack-results.json"));
for (const run of runs) {
  run.css = Object.fromEntries(
    Object.keys(run.assets).map((name) => [
      name,
      read("../../results/css/" + run.scenario + "/" + run.mode + "/" + name),
    ]),
  );
}
const out = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>为什么 CSS 需要单独的分包算法？ · CssChunkingPlugin 设计 01</title><style>${read("page.css")}</style></head>
<body id="top"><header><a href="#top"><b>Rspack</b>　/　CssChunkingPlugin 设计</a><a href="http://127.0.0.1:8080/global/?page=a" target="_blank" rel="noopener"><b>打开 rspack dev ↗</b></a></header>
<main><aside><nav aria-label="目录"><p>本文目录</p>${toc}<a href="#code"><span>↳</span>实验与源码</a></nav></aside>
<article><div class="intro">CSS CHUNKING　 /　 01</div><h1>为什么 CSS 需要单独的分包算法？</h1>${body}<footer><a href="#top">↑　回到开头</a></footer></article></main>
<script>const observed = ${JSON.stringify(runs)};
${read("demo.js")}</script></body></html>`;
fs.writeFileSync(new URL("../index.html", import.meta.url), out);
