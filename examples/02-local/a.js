import { base } from "./base.module.css";
import { sale } from "./sale.module.css";
import { disabled } from "./disabled.module.css";

document.querySelector("main").innerHTML = `
  <button class="${base} ${sale}">立即购买</button>
  <button class="${base} ${sale} ${disabled}" disabled>已售罄</button>
`;
