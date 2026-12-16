import { showStyles } from "../show-styles.js";

const page = new URLSearchParams(location.search).get("page");
const route = page === "b" ? import("./b.js") : import("./a.js");

route.then(() => showStyles(page));
