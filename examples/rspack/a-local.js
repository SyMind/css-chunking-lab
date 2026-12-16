import { Button } from "./Button.js";
import { sale } from "./sale.module.css";
import { disabled } from "./disabled.module.css";

const main = document.querySelector("main");
main.innerHTML = "<h1>A · 限时特卖</h1>";
main.append(
  Button("立即购买", sale),
  " ",
  Button("已售罄", sale + " " + disabled, true),
);
