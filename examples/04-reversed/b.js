import { signup } from "./signup.module.css";
import { sale } from "./sale.module.css";

const main = document.querySelector("main");
main.innerHTML = "<h1>B · 主题预览</h1>";
const button = document.createElement("button");
button.className = sale + " " + signup;
button.textContent = "预览主题";
main.append(button);
