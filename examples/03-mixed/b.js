import { base } from "./base.module.css";
import "./signup.css";
import { disabled } from "./disabled.module.css";

document.querySelector("main").innerHTML = `
  <button class="${base} action">立即报名</button>
  <button class="${base} action ${disabled}" disabled>名额已满</button>
`;
