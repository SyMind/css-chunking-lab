export function setupComparison(page) {
  const main = document.querySelector("main");
  const footer = main.querySelector(".footer");
  const list = document.querySelector("footer ol");
  const files = [...list.children];
  main.style.cssText =
    "display:flex; flex-wrap:wrap; gap:1.5em; padding:16px; margin:12px 0 20px; background:#f4f7fa; font-weight:600";
  list.style.overflowWrap = "anywhere";
  list.previousElementSibling.textContent = `CSS 引用顺序 · ${files.length} 个请求`;
  // Browsers restrict access to the CSS rules of local file URLs.
  if (location.protocol !== "file:") {
    for (const item of files) {
      const href = item.querySelector("a").href;
      const sheet = [...document.styleSheets].find((s) => s.href === href);
      const selectors = Array.from(sheet.cssRules, (rule) => rule.selectorText);
      item.prepend(selectors.join(" → ") + "　");
    }
  }
  const order = [...main.children].map((el) => el.textContent).join(" → ");
  main.insertAdjacentHTML(
    "beforebegin",
    `
    <p>导入顺序　${order}</p>
    <label><input type="checkbox" id="overlap"> 让页脚也使用 <code>.sidebar</code></label>
  `,
  );
  const toggle = document.querySelector("#overlap");
  const note = document.createElement("p");
  note.setAttribute("aria-live", "polite");
  list.after(note);
  toggle.checked = new URLSearchParams(location.search).get("overlap") === "1";
  function update() {
    footer.classList.toggle("sidebar", toggle.checked);
    const color =
      getComputedStyle(footer).color === "rgb(4, 120, 87)" ? "绿" : "灰";
    footer.textContent = `页脚（${color}） · .${footer.className.split(" ").join(".")}`;
    if (page === "b") {
      note.textContent =
        "关于页只用页头、标题、正文和页脚。严格模式为文章页的三个专属组件留出位置，默认模式将四份共享样式合并。";
    } else if (toggle.checked) {
      note.textContent =
        color === "绿"
          ? "两条规则都匹配页脚。.sidebar 排在 .footer 后面，页脚变绿。"
          : "两条规则都匹配页脚。.footer 排在 .sidebar 后面，页脚保持灰色。";
    } else if (!document.querySelector("a[data-mode]")) {
      note.textContent = "勾选后，侧栏和页脚的样式会同时匹配页脚。";
    } else {
      note.textContent =
        files.length === 7
          ? "四份共享样式之间各有一个文章页专属组件。严格模式保留这三个位置，生成七份 CSS。"
          : "关于页没有侧栏、作者和反馈也能用这四个共享组件。loose 将共享样式合并，文章页少发三次请求。";
    }
    if (location.protocol !== "file:") {
      const current = new URL(location.href);
      if (toggle.checked) current.searchParams.set("overlap", "1");
      else current.searchParams.delete("overlap");
      history.replaceState(null, "", current);
    }
    for (const link of document.querySelectorAll("a[data-mode]")) {
      link.search = location.search;
    }
  }
  toggle.onchange = update;
  update();
}
