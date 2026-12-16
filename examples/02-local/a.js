import "./base.css";
import { action } from "./sale.module.css";
import "./disabled.css";

document.querySelector("main").innerHTML = `
  <button class="base ${action}">立即购买</button>
  <button class="base ${action} disabled" disabled>已售罄</button>
`;
