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
function renderPanel(run, id, showClasses) {
  const page = run.pages[id];
  const { files } = page;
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
  if (showClasses) panel.append(make("code", "button-class", page.classes[0]));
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
  const run = observed.find((r) => r.scenario === scenario && r.mode === mode);
  const count = section.querySelector(".file-count");
  if (count)
    count.textContent = `共生成 ${Object.keys(run.assets).length} 份 CSS · A 加载 ${run.pages.a.files.length} 份 · B 加载 ${run.pages.b.files.length} 份`;
  const twins = section.querySelector(".twins");
  twins.replaceChildren();
  for (const page of ["a", "b"]) {
    const panel = renderPanel(run, page, id !== "split");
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
      if (rgb !== run.pages[page].colors[i]) throw Error("颜色与记录不一致");
    });
  }
  const detail = section.querySelector(".detail");
  detail.textContent = tip;
  for (const id of ["a", "b"]) {
    const link = make("a", "open-demo", "打开 " + id.toUpperCase() + " ↗");
    link.href = `http://127.0.0.1:${mode === "on" ? 8088 : 8080}/${scenario}/?page=${id}`;
    link.target = "_blank";
    link.rel = "noopener";
    detail.append("　", link);
  }
}
const tips = {
  off: "页面配色排在公共包之后，两个禁用按钮都失去了灰色。",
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
options("order", "off", (mode) => draw("split", "global", mode, tips[mode]));
let scenario = "global",
  mode = "on";
function update() {
  let tip = tips.off;
  if (mode !== "off") {
    if (scenario === "global")
      tip = "两页都使用 action，插件把两份配色分开，每页只加载自己的配色。";
    if (scenario === "local")
      tip = "两页共用一份 CSS。局部类名不同，额外加载的另一种配色不会匹配。";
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
function setupLayout() {
  const section = document.getElementById("layout");
  const toggle = section.querySelector("#overlap");
  const twins = section.querySelector(".twins");
  const names = { header: "页头", sidebar: "侧栏", footer: "页脚" };
  const tokens = { header: "base", sidebar: "sale", footer: "disabled" };
  let page = "a";

  function render() {
    const runs = ["layout", "layout-loose"].map((scenario) =>
      observed.find((r) => r.scenario === scenario && r.mode === "on"),
    );
    const classes = runs[0].pages[page].classes;
    section.querySelector(".imports").textContent =
      "导入顺序　" + classes.map((c) => names[c]).join(" → ");
    twins.replaceChildren();
    for (const run of runs) {
      const strict = run.scenario === "layout";
      const files = run.pages[page].files;
      const bytes = files.reduce((n, file) => n + run.assets[file], 0);
      const panel = make("div", "panel");
      panel.append(
        make(
          "h4",
          "",
          `${strict ? "strict" : "loose"} · ${files.length} 个请求 · ${bytes} B`,
        ),
      );
      const seq = make("div", "seq");
      const host = make("div", "layout-preview");
      const root = host.attachShadow({ mode: "open" });
      for (const name of files) {
        if (seq.childElementCount) seq.append(make("span", "arr", "→"));
        const file = make("span", "file");
        const group = make("span", "tokens");
        for (const [, cls] of run.css[name].matchAll(/\.(\w+)\s*\{/g)) {
          group.append(
            make("span", "token " + tokens[cls] + "-token", names[cls]),
          );
        }
        file.append(make("span", "filename", name), group);
        seq.append(file);
        root.append(make("style", "", run.css[name]));
      }
      for (const cls of classes) {
        const el = make("span", cls, names[cls]);
        if (cls === "footer" && toggle.checked) el.classList.add("sidebar");
        root.append(el);
      }
      const link = make("a", "open-demo", "打开 rspack dev ↗");
      link.href =
        `http://127.0.0.1:8088/${run.scenario}/?page=${page}` +
        (toggle.checked ? "&overlap=1" : "");
      link.target = "_blank";
      link.rel = "noopener";
      panel.append(seq, host, link);
      twins.append(panel);
      const footer = root.querySelector(".footer");
      const color = words[getComputedStyle(footer).color];
      footer.append("（" + color + "）");
    }
    const change = page === "a" && toggle.checked;
    section.querySelector(".detail").textContent = change
      ? "页脚同时匹配两条规则。strict 下灰色在后，loose 下绿色在后。"
      : page === "b"
        ? "关于页没有导入侧栏样式。页头和页脚合成一份，省下一个请求。"
        : "loose 把页脚移到侧栏之前，和页头合并。少发一次请求，颜色不变。";
  }
  toggle.onchange = render;
  options("layout", page, (id) => {
    page = id;
    render();
  });
}
setupLayout();
function setupRuntime() {
  const log = [];
  const common = {
    base() {
      log.push("base");
    },
    disabled() {
      log.push("disabled");
    },
  };
  function sale() {
    log.push("sale");
  }

  const calls = [common.base, sale, common.disabled];
  const step = document.getElementById("run-call");
  function render() {
    const next = calls[log.length];
    step.disabled = !next;
    step.textContent = next ? "调用 " + next.name + "()" : "调用完成";
    document.getElementById("call-log").textContent =
      log.join(" → ") || "尚未调用";
  }
  step.onclick = () => {
    calls[log.length]();
    render();
  };
  document.getElementById("reset-calls").onclick = () => {
    log.length = 0;
    render();
  };
  render();
}
setupRuntime();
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
