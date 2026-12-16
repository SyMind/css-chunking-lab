const make = (tag, cls = "", text = "") => {
  const element = document.createElement(tag);
  element.className = cls;
  element.textContent = text;
  return element;
};
const labels = {
  "#1e40af": ["base", "基础"],
  "#047857": ["sale", "特卖"],
  "#7c3aed": ["signup", "报名"],
  "#64748b": ["disabled", "禁用"],
};
const words = {
  "rgb(30, 64, 175)": "蓝",
  "rgb(4, 120, 87)": "绿",
  "rgb(124, 58, 237)": "紫",
  "rgb(100, 116, 139)": "灰",
};
function renderPanel(run, id, reverse) {
  const page = run.pages[id];
  const files = reverse ? [...page.files].reverse() : page.files;
  const panel = make("div", "panel");
  const isA = id === "a";
  const bytes = files.reduce((total, name) => total + run.assets[name], 0);
  panel.append(
    make(
      "h4",
      "",
      (isA ? "A · 限时特卖" : "B · 活动报名") + "　" + bytes + " B",
    ),
  );
  const seq = make("div", "seq");
  panel.append(seq);
  for (const name of files) {
    if (seq.childElementCount) seq.append(make("span", "arr", "→"));
    const file = make("span", "file");
    const tokens = make("span", "tokens");
    file.append(make("span", "filename", name), tokens);
    for (const [, hex] of run.css[name].matchAll(
      /background-color:\s*(#\w+)/g,
    )) {
      const [kind, label] = labels[hex];
      tokens.append(make("span", "token " + kind + "-token", label));
    }
    seq.append(file);
  }
  // Keep styles from one HTML out of the other panel and out of the article.
  const details = make("details");
  details.append(
    make("summary", "", "查看 CSS 与按钮类名"),
    make(
      "pre",
      "",
      files
        .map((name) => "/* " + name + " */\n" + run.css[name].trim())
        .join("\n\n") +
        "\n\n" +
        page.classes.map((c) => 'class="' + c + '"').join("\n"),
    ),
  );

  const titles = isA ? ["立即购买", "已售罄"] : ["立即报名", "名额已满"];
  for (const [i, c] of page.classes.entries()) {
    const row = make("div", "row");
    const button = make("button", c, titles[i]);
    button.disabled = i === 1;
    const host = make("span", "preview");
    const root = host.attachShadow({ mode: "open" });
    for (const name of files) root.append(make("style", "", run.css[name]));
    root.append(button);
    row.append(host);
    panel.append(row);
  }
  panel.append(details);
  return panel;
}
function draw(id, scenario, mode, tip) {
  const section = document.getElementById(id);
  const reverse = mode === "reverse";
  const run = observed.find(
    (r) => r.scenario === scenario && r.mode === (reverse ? "common" : mode),
  );
  const twins = section.querySelector(".twins");
  twins.replaceChildren();
  for (const page of ["a", "b"]) {
    const panel = renderPanel(run, page, reverse);
    twins.append(panel);
    const buttons = Array.from(panel.querySelectorAll(".preview"), (host) =>
      host.shadowRoot.querySelector("button"),
    );
    buttons.forEach((button, i) => {
      const rgb = getComputedStyle(button).backgroundColor;
      const expected = i === 1 ? "灰" : page === "a" ? "绿" : "紫";
      const ok = expected === words[rgb];
      const row = panel.querySelectorAll(".row")[i];
      row.append(
        make(
          "span",
          ok ? "ok" : "wrong",
          words[rgb] + (ok ? " ✓" : " ✗ 应为" + expected),
        ),
      );
      if (!reverse && rgb !== run.pages[page].colors[i])
        throw Error("颜色与记录不一致");
    });
  }
  const detail = section.querySelector(".detail");
  detail.textContent = tip;
  if (!reverse) {
    for (const id of ["a", "b"]) {
      const link = make("a", "open-demo", "打开 " + id.toUpperCase() + " ↗");
      link.href =
        "http://127.0.0.1:8080/" + scenario + "/" + mode + "/" + id + ".html";
      link.target = "_blank";
      link.rel = "noopener";
      detail.append("　", link);
    }
  }
}
const tips = {
  off: "各页一份完整样式。显示正确，基础和禁用态各输出两次。",
  all: "两个页面都加载了两条 .action，A 的可用按钮被后面的报名紫覆盖。",
  common: "页面配色排在公共包之后，两个禁用按钮都失去了灰色。",
  reverse: "禁用态恢复了，可用按钮又被基础蓝覆盖。",
  on: "共享基础和禁用态，中间只加载各自的配色。两个页面都正确。",
};
function options(attribute, initial, select) {
  const buttons = document.querySelectorAll("[data-" + attribute + "]");
  for (const b of buttons)
    b.onclick = () => {
      for (const item of buttons)
        item.setAttribute("aria-pressed", String(item === b));
      select(b.dataset[attribute]);
    };
  document.querySelector("[data-" + attribute + "=" + initial + "]").click();
}
options("order", "common", (mode) => draw("split", "global", mode, tips[mode]));
let scenario = "mixed",
  mode = "on";
function update() {
  let tip = tips.off;
  if (mode !== "off") {
    if (scenario === "global") tip = tips.on;
    if (scenario === "local")
      tip = "两页共用一份 CSS。局部类名不同，额外加载的另一种配色不会匹配。";
    if (scenario === "mixed")
      tip =
        mode === "strict"
          ? "B 仍然加载了特卖绿，但禁用灰独立成文件，重新排在报名紫之后。"
          : "B 的按钮没有 ui_sale。覆盖禁用灰的是最后那份报名紫。";
  }
  draw("scope", scenario, mode, tip);
}
options("scope", scenario, (value) => {
  scenario = value;
  update();
});
options("mode", mode, (value) => {
  mode = value;
  update();
});
const toc = Array.from(document.querySelectorAll("nav a"));
function sync() {
  const start = toc
    .filter(
      (a) =>
        document.getElementById(a.hash.slice(1)).getBoundingClientRect().top <
        150,
    )
    .at(-1);
  for (const a of toc) a.classList.toggle("active", a === start);
}
window.addEventListener("scroll", sync, { passive: true });
sync();
