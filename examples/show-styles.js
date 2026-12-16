// Inspect the links Rspack inserted after the route has loaded.
export function showStyles(page) {
  const heading = document.querySelector("h1");
  heading.textContent += page === "b" ? " · Page B" : " · Page A";
  document.title = heading.textContent;
  for (const link of document.querySelectorAll("a[data-mode]")) {
    link.search = location.search;
  }

  const list = document.querySelector("footer ol");
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    const file = document.createElement("a");
    file.href = link.href;
    file.target = "_blank";
    file.textContent = new URL(link.href).pathname.split("/").pop();
    const item = document.createElement("li");
    item.append(file);
    list.append(item);
  }
}
