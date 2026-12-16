import "./base.css";
import "./sale.css";
import "./disabled.css";

document.querySelector("main").innerHTML = `
  <button class="base action">立即购买</button>
  <button class="base action disabled" disabled>已售罄</button>
`;
