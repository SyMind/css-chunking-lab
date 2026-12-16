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
  main.insertAdjacentHTML(
    "beforebegin",
    `
    <p>导入顺序　${page === "b" ? "Header → Footer" : "Header → Sidebar → Footer"}</p>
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
        "关于页有 Footer，没有 Sidebar。loose 据此推断，文章页的页脚样式也可以放到侧栏之前。";
    } else if (toggle.checked) {
      note.textContent =
        color === "绿"
          ? "两条规则都匹配页脚。.sidebar 排在 .footer 后面，页脚变绿。"
          : "两条规则都匹配页脚。.footer 排在 .sidebar 后面，页脚保持灰色。";
    } else if (!document.querySelector("a[data-mode]")) {
      note.textContent = "勾选后，侧栏和页脚的样式会同时匹配页脚。";
    } else {
      note.textContent =
        files.length === 3
          ? "页头和页脚分开输出，侧栏样式可以放在中间。"
          : "关于页单独使用页头和页脚。loose 允许页脚提前和页头合并，文章页少发一次请求。";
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
