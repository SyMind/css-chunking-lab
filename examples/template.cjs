const projects = {
  global: "01 全局配色",
  local: "02 局部配色",
  mixed: "03 混合配色",
  reversed: "04 相反顺序",
};

// Only the imports in a.js and b.js provide stylesheets.
exports.template = ({ name, mode, all }) => {
  const title = projects[name];
  const strict = name === "mixed" || name === "reversed";
  const strategy =
    mode === "off"
      ? "SplitChunks"
      : "SplitChunks + CssChunkingPlugin" + (strict ? " (strict)" : "");
  const nav = all
    ? Object.entries(projects)
        .map(([key, label]) =>
          key === name ? label : `<a href="/${key}/?page=a">${label}</a>`,
        )
        .join("　")
    : "";
  return `<!doctype html><html lang="zh-CN"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} · ${strategy}</title>
    </head><body style="max-width:960px;margin:6vh auto;padding:0 5%;font:17px/1.7 system-ui;color:#172d37">
    <nav>${nav}</nav>
    <h1>${title}</h1>
    <p>${strategy}　CSS_CHUNKING=${mode === "on" ? 1 : 0}</p>
    <p><a href="?page=a">Page A</a>　<a href="?page=b">Page B</a></p>
    <main></main>
    <footer><b>CSS 引用顺序</b><ol></ol></footer>
    </body></html>`;
};
