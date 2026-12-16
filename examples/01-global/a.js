import { Button } from "./Button.js";
import "./sale.css";
import { disabled } from "./disabled.module.css";

const main = document.querySelector("main");
main.innerHTML = "<h1>A · 限时特卖</h1>";
main.append(
  Button("立即购买", "action"),
  " ",
  Button("已售罄", "action " + disabled, true),
);
