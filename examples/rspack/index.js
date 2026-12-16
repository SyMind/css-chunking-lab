const load = {
  a: () => import(/* webpackChunkName: "a" */ "./a.js"),
  b: () => import(/* webpackChunkName: "b" */ "./b.js"),
};

async function show(id) {
  const { priceClass } = await load[id]();
  const main = document.querySelector("main");
  const ordinary = document.createElement("p");
  ordinary.className = priceClass;
  ordinary.textContent = "普通价 ¥99";
  const vip = document.createElement("p");
  vip.className = priceClass + " vip";
  vip.textContent = "贵宾价 ¥79";
  main.replaceChildren(ordinary, vip);
  main.dataset.page = id;
  const links = document.querySelectorAll('link[rel="stylesheet"]');
  document.querySelector("output").textContent = Array.from(links, (link) =>
    link.href.split("/").pop(),
  ).join(" → ");
}

for (const button of document.querySelectorAll("button")) {
  button.onclick = () => show(button.value);
}
show(location.hash === "#b" ? "b" : "a");
