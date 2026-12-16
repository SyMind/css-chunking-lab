import { Button } from "./Button.js";
import "./signup.css";
import { disabled } from "./disabled.module.css";

const main = document.querySelector("main");
main.innerHTML = "<h1>B · 活动报名</h1>";
main.append(
  Button("立即报名", "action"),
  " ",
  Button("名额已满", "action " + disabled, true),
);
