const projects = {
  global: "01 全局配色",
  local: "02 局部配色",
  mixed: "03 混合配色",
  reversed: "04 相反顺序",
};
const strategies = {
  off: "默认 SplitChunks",
  all: "SplitChunks · 全部合并",
  common: "SplitChunks · 抽公共包",
  on: "CssChunkingPlugin",
  strict: "CssChunkingPlugin · strict",
};

// Plain links load a fresh document. Keep navigation styles inline so the
// example's <link> tags are exactly those emitted for its CSS imports.
function links(items, current, url) {
  return Object.entries(items)
    .map(([key, label]) =>
      key === current
        ? `<strong aria-current="page" style="color:#08675f;background:#e0f3ed;padding:4px 8px;border-radius:5px">${label}</strong>`
        : `<a style="color:#405568" href="${url(key)}">${label}</a>`,
    )
    .join("　");
}

exports.template = ({ name, mode, id, dev, all, modes }) => {
  const nav = dev
    ? `<header style="line-height:2.3;color:#536572;border-bottom:1px solid #dce4e5;padding-bottom:16px">
    <b>Rspack dev</b>　 /　${all ? links(projects, name, (k) => "/" + k + "/off/" + id + ".html") : projects[name]}
    <nav>${links(Object.fromEntries(modes.map((k) => [k, strategies[k]])), mode, (k) => "/" + name + "/" + k + "/" + id + ".html")}</nav>
    <nav>${links({ a: "Page A", b: "Page B" }, id, (k) => "/" + name + "/" + mode + "/" + k + ".html")}</nav>
  </header>`
    : "";
  const inspector = dev
    ? `<footer style="margin-top:48px;border-top:1px solid #dce4e5;padding-top:18px;color:#405568">
    <b>HTML 中的 CSS 引用顺序</b>
    <ol style="line-height:2;overflow-wrap:anywhere"></ol>
    <script>
      for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
        const item = document.createElement("li");
        const file = document.createElement("a");
        file.href = link.href;
        file.target = "_blank";
        file.rel = "noopener";
        file.textContent = new URL(link.href).pathname.split("/").pop();
        item.append(file);
        document.querySelector("footer ol").append(item);
      }
    </script>
  </footer>`
    : "";
  return `<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${projects[name]} · ${strategies[mode]} · ${id.toUpperCase()}</title>
    </head><body style="max-width:1060px;margin:5vh auto;padding:0 5%;font:17px/1.6 system-ui;color:#172d37">
    ${nav}<main></main>${inspector}</body></html>`;
};
