import { action as sale } from "./sale.module.css";
import { action as signup } from "./signup.module.css";

document.querySelector("main").innerHTML =
  `<button class="${sale} ${signup}">预览主题</button>`;
