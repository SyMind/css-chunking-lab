const byId = (id) => document.getElementById(id);
const colors = {
  ".price": "red",
  ".sale": "green",
  ".member": "orange",
  ".vip": "blue",
};
const words = {
  "rgb(255, 0, 0)": "红",
  "rgb(0, 128, 0)": "绿",
  "rgb(0, 0, 255)": "蓝",
  "rgb(255, 165, 0)": "橙",
};
const labels = {
  ".price": "base",
  ".sale": "sale",
  ".member": "member",
  ".vip": "theme",
};
const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
};
function render(id, title, files, page) {
  const el = byId(id);
  el.replaceChildren();
  if (title) el.append(make("h4", "", title));
  const seq = make("div", "seq", "");
  el.append(seq);
  files.forEach(({ name, selectors: group }, index) => {
    const st = document.createElement("style");
    st.textContent = group
      .map((c) => "#" + id + " " + c + "{color:" + colors[c] + "}")
      .join("");
    el.append(st);
    const file = make("span", "file", "");
    const tokens = make("span", "tokens", "");
    file.append(make("span", "filename", name), tokens);
    for (const c of group)
      tokens.append(make("span", "token " + labels[c] + "-token", labels[c]));
    if (index) seq.append(make("span", "arr", "→"));
    seq.append(file);
  });
  const actual = [];
  for (const vip of [false, true]) {
    const row = make("div", "row", "");
    const value = make(
      "strong",
      "price " + (page === "a" ? "sale" : "member") + (vip ? " vip" : ""),
      vip ? "¥79" : "¥99",
    );
    row.append(make("span", "", vip ? "贵宾价" : "普通价"), value);
    el.append(row);
    const rgb = getComputedStyle(value).color;
    actual.push(rgb);
    const right = words[rgb] === (vip ? "蓝" : page === "a" ? "绿" : "橙");
    row.append(
      make(
        "span",
        right ? "ok" : "wrong",
        words[rgb] + "色 " + (right ? "✓" : "✗"),
      ),
    );
  }
  return actual;
}
function mark(buttons, chosen) {
  for (const b of document.querySelectorAll(buttons))
    b.setAttribute("aria-pressed", String(chosen === b));
}
function sample(mode, path) {
  const run = observed.find((r) => r.mode === mode);
  const step = run.traces.find((t) => t.seq.startsWith(path)).steps[
    path.length - 1
  ];
  const files = step.files.map((name) => ({ name, ...run.assets[name] }));
  return { files, expected: step.colors };
}
const tips = {
  off: "一份 a.css 就能排好顺序。切到 B 时，b.css 还会带来另一份基础和主题。",
  common: "common.css 里的主题被后面的促销绿覆盖，贵宾价也变绿了。",
  reverse: "把 common.css 移到后面，基础红又覆盖了促销绿。",
  on: "拆开基础和主题，促销绿才能插到中间。两行价格都正确。",
};
for (const b of document.querySelectorAll("[data-order]")) {
  b.onclick = () => {
    mark("[data-order]", b);
    const mode = b.dataset.order;
    const { files } = sample(mode === "reverse" ? "common" : mode, "a");
    if (mode === "reverse") files.reverse();
    render("split", "", files, "a");
    byId("split-tip").textContent = tips[mode];
  };
}
const titles = {
  off: "关闭插件",
  on: "开启插件",
  strict: "开启 strict",
  common: "强制抽公共包",
};
let path = "aba",
  right = "on";
function draw() {
  const page = path.at(-1);
  byId("current").textContent =
    (page === "a" ? "A · 促销页　普通价应为绿" : "B · 会员页　普通价应为橙") +
    "，贵宾价应为蓝";
  for (const [id, mode] of [
    ["off", "off"],
    ["comparison", right],
  ]) {
    const { files, expected } = sample(mode, path);
    const actual = render(id, titles[mode], files, page);
    if (actual.join() !== expected.join())
      throw Error("计算颜色与实验记录不一致");
  }
  byId("nav-tip").textContent =
    right === "common"
      ? "公共包把基础和主题放进同一份文件，因此页面专属规则总在主题后面。"
      : path.length === 1
        ? "两种构建在直达页面时都按原顺序应用规则。"
        : path.length === 2
          ? "右侧新来的 " +
            (page === "b" ? "member" : "sale") +
            " 排在 theme 后面，贵宾价也跟着变色。"
          : "左侧第二份 base 覆盖了普通价。右侧的 base 只有一份。";
}
for (const b of document.querySelectorAll("[data-seq]"))
  b.onclick = () => {
    mark("[data-seq]", b);
    path = b.dataset.seq;
    draw();
  };
for (const b of document.querySelectorAll("[data-mode]"))
  b.onclick = () => {
    mark("[data-mode]", b);
    right = b.dataset.mode;
    draw();
  };
document.querySelector("[data-order=common]").click();
document.querySelector("[data-mode=on]").click();
document.querySelector("[data-seq=aba]").click();
const toc = Array.from(document.querySelectorAll("nav a"));
function sync() {
  const start = toc
    .filter((a) => byId(a.hash.slice(1)).getBoundingClientRect().top < 150)
    .at(-1);
  for (const a of toc) a.classList.toggle("active", a === start);
}
window.addEventListener("scroll", sync, { passive: true });
sync();
