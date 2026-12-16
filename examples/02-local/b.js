import { base } from "./base.module.css";
import { signup } from "./signup.module.css";
import { disabled } from "./disabled.module.css";

document.querySelector("main").innerHTML = `
  <button class="${base} ${signup}">立即报名</button>
  <button class="${base} ${signup} ${disabled}" disabled>名额已满</button>
`;
