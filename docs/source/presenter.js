const scenes = [
  [
    "global/off",
    "默认 SplitChunks",
    "两页各自打包，颜色都正确",
    "先看两个灰色的禁用按钮。展开 a.css 和 b.css，基础样式和禁用态各写了两次。",
  ],
  [
    "global/all",
    "强制合并全部 CSS",
    "为什么特卖页也变紫了？",
    "A 和 B 共用 all.css。两条 .action 同时命中「立即购买」，后面的报名紫覆盖了特卖绿。",
  ],
  [
    "global/common",
    "只抽公共 CSS",
    "为什么禁用按钮和可用按钮同色？",
    "common.css 把基础和禁用态装在了一起。两个页面的配色都排在禁用灰之后。",
  ],
  [
    "global/on",
    "开启 CssChunkingPlugin",
    "把页面配色留在两份共享样式之间",
    "两页共享第一份和最后一份文件，中间只加载自己的配色。按钮颜色恢复了，每页需要三份 CSS。",
  ],
  [
    "local/on",
    "两页局部 · 默认插件",
    "一份 CSS 也能保住两页配色",
    "局部类名不同，另一页的配色不会命中本页按钮。每页多加载一条规则，换来更少的文件。",
  ],
  [
    "mixed/on",
    "A 局部、B 全局 · 默认插件",
    "只改 A，为什么 B 的禁用态错了？",
    "看 B 的「名额已满」。第一份文件已包含禁用灰，后面的全局报名紫覆盖了它。",
  ],
  [
    "mixed/strict",
    "A 局部、B 全局 · strict",
    "让禁用灰重新排到最后",
    "strict 把禁用态独立成文件。B 仍然加载了 A 的局部配色，但禁用按钮已经恢复灰色。",
  ],
  [
    "global/strict",
    "两页全局 · strict",
    "两页都用全局配色",
    "两份页面配色彼此隔离。这个例子中 strict 和默认插件的分组相同。",
  ],
  [
    "mixed/off",
    "A 局部、B 全局 · 关闭插件",
    "混合配色的原始顺序",
    "每页单独保留一套完整规则，禁用态都排在最后。",
  ],
  [
    "local/off",
    "两页局部 · 关闭插件",
    "局部类名也会重复打包",
    "两页各自加载所需的配色。基础和禁用态各有两份副本。",
  ],
  [
    "local/strict",
    "两页局部 · strict",
    "严格保序也可以合并文件",
    "两种局部配色不会互相命中，四条规则可以共用一份 CSS。",
  ],
];
const $ = (selector) => document.querySelector(selector);
const bytes = (text) => new TextEncoder().encode(text).length;
const labels = {
  "#1e40af": "基础",
  "#047857": "特卖",
  "#7c3aed": "报名",
  "#64748b": "禁用",
};
function page(key, id, { css, pages }) {
  const view = $("#view").content.cloneNode(true);
  const url = "../out/" + key + "/" + id + ".html";
  view.querySelector("code").textContent = id + ".html";
  view.querySelector("a").href = url;
  const frame = view.querySelector("iframe");
  frame.title = "页面 " + id.toUpperCase();
  frame.src = url;
  const files = pages[id];
  const size = files.reduce((n, file) => n + bytes(css[file]), 0);
  view.querySelector(".order").textContent =
    "样式表顺序　·　" + files.length + " 份　" + size + " B";
  const panel = view.querySelector(".files");
  const pre = view.querySelector("pre");
  for (const file of files) {
    const button = document.createElement("button");
    const name = document.createElement("code");
    name.textContent = file;
    button.append(name);
    for (const [, hex] of css[file].matchAll(/background-color:\s*(#\w+)/g)) {
      const badge = document.createElement("span");
      badge.textContent = labels[hex] || hex;
      badge.style.color = hex;
      button.append(badge);
    }
    button.setAttribute("aria-expanded", "false");
    button.onclick = () => {
      const close = button.getAttribute("aria-expanded") === "true";
      for (const b of panel.children) b.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-expanded", String(!close));
      pre.textContent =
        "/* " + file + " · " + bytes(css[file]) + " B */\n" + css[file].trim();
      pre.hidden = close;
    };
    panel.append(button);
  }
  return view;
}
function currentIndex() {
  return Math.max(
    0,
    scenes.findIndex(([key]) => key === location.hash.slice(1)),
  );
}
function render() {
  const index = currentIndex();
  const [key, label, title, hint] = scenes[index];
  const data = window.rspackDemo[key];
  $("#cases").value = key;
  $("#step").textContent = index + 1 + " / " + scenes.length;
  $("h1").textContent = title;
  $("#hint").textContent = hint;
  const assets = Object.values(data.css);
  $("#stats").textContent =
    "全部 CSS　" +
    assets.length +
    " 份　·　" +
    assets.reduce((n, css) => n + bytes(css), 0) +
    " B";
  $(".views").replaceChildren(page(key, "a", data), page(key, "b", data));
  document.title = label + " · Rspack CSS 分包";
}
function move(delta) {
  const index = (currentIndex() + delta + scenes.length) % scenes.length;
  location.hash = scenes[index][0];
}
if (window.rspackDemo) {
  $("#missing").hidden = true;
  $("#stage").hidden = false;
  scenes.forEach(([key, title], i) =>
    $("#cases").add(new Option(i + 1 + "　" + title, key)),
  );
  $("#cases").onchange = (e) => {
    location.hash = e.target.value;
  };
  $("#prev").onclick = () => move(-1);
  $("#next").onclick = () => move(1);
  document.addEventListener("keydown", (e) => {
    if (
      e.target.tagName === "SELECT" ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey
    )
      return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowRight" ? 1 : -1);
    }
  });
  $("#full").hidden = !document.fullscreenEnabled;
  $("#full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  document.onfullscreenchange = () => {
    $("#full").textContent = document.fullscreenElement ? "退出全屏" : "全屏";
  };
  window.addEventListener("hashchange", render);
  render();
}
