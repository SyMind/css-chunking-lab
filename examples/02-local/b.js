import "./base.css";
import { action } from "./signup.module.css";
import "./disabled.css";

document.querySelector("main").innerHTML = `
  <button class="base ${action}">立即报名</button>
  <button class="base ${action} disabled" disabled>名额已满</button>
`;
