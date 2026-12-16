import { base } from "./base.module.css";

export function Button(label, className, disabled = false) {
  const button = document.createElement("button");
  button.className = base + " " + className;
  button.disabled = disabled;
  button.textContent = label;
  return button;
}
