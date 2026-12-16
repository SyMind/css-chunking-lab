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
  files.forEach((group, index) => {
    const st = document.createElement("style");
    st.textContent = group
      .map((c) => "#" + id + " " + c + "{color:" + colors[c] + "}")
      .join("");
    el.append(st);
    const file = make("span", "file", "");
    for (const c of group)
      file.append(make("span", "token " + labels[c] + "-token", labels[c]));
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
const arrangements = {
  first: [
    [[".price", ".vip"], [".sale"]],
    "贵宾价也带有 sale 类，最后的绿色覆盖了主题蓝。",
  ],
  last: [
    [[".sale"], [".price", ".vip"]],
    "普通价没有 vip 类，最后命中的是基础红。",
  ],
  apart: [
    [[".price"], [".sale"], [".vip"]],
    "现在 sale 能插进 base 和 theme 之间。两行价格都正确。",
  ],
};
for (const button of document.querySelectorAll("[data-order]"))
  button.onclick = () => {
    mark("[data-order]", button);
    const [files, tip] = arrangements[button.dataset.order];
    render("split", "", files, "a");
    byId("split-tip").textContent = tip;
  };
for (const button of document.querySelectorAll("[data-seq]"))
  button.onclick = () => {
    mark("[data-seq]", button);
    const seq = button.dataset.seq,
      page = seq.at(-1);
    byId("current").textContent =
      (page === "a" ? "A · 促销页　普通价应为绿" : "B · 会员页　普通价应为橙") +
      "，贵宾价应为蓝";
    for (const mode of ["off", "strict"]) {
      const step = observed.find(
        (x) => x.mode === mode && x.seq.startsWith(seq),
      ).steps[seq.length - 1];
      const actual = render(
        mode,
        mode === "off" ? "关闭 CSS Chunking" : "开启 strict",
        step.css,
        page,
      );
      if (actual.join() !== step.colors.join())
        throw Error("本页计算颜色与实验不一致");
    }
    byId("nav-tip").textContent =
      seq.length === 1
        ? "新文档里只有当前页面需要的规则。两种分包方式都能得到预期颜色。"
        : seq.length === 2
          ? "开启 strict 时，" +
            (page === "b" ? "member" : "sale") +
            " 追加到了 theme 后面，覆盖了贵宾价的蓝色。"
          : "关闭分包优化时，另一页的文件里有第二份 base。它在返回后仍然匹配普通价。";
  };
document.querySelector("[data-order=first]").click();
document.querySelector("[data-seq=ab]").click();
const toc = Array.from(document.querySelectorAll("nav a"));
function sync() {
  const start = toc
    .filter((a) => byId(a.hash.slice(1)).getBoundingClientRect().top < 150)
    .at(-1);
  for (const a of toc) a.classList.toggle("active", a === start);
}
window.addEventListener("scroll", sync, { passive: true });
sync();
