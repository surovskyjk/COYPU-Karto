// Minimal DOM builder used instead of a UI framework

type Child = Node | string | null | undefined | false;

export interface ElementOptions {
  className?: string;
  attributes?: Record<string, string>;
  text?: string;
  onClick?: (event: MouseEvent) => void;
  onInput?: (event: Event) => void;
  onChange?: (event: Event) => void;
}

// Create an element with options and children
export function h<K extends keyof HTMLElementTagNameMap>(tagName: K, options: ElementOptions = {}, children: Child[] = []): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName);
  if (options.className) element.className = options.className;
  for (const [name, value] of Object.entries(options.attributes ?? {})) element.setAttribute(name, value);
  if (options.text !== undefined) element.textContent = options.text;
  if (options.onClick) element.addEventListener("click", options.onClick as EventListener);
  if (options.onInput) element.addEventListener("input", options.onInput);
  if (options.onChange) element.addEventListener("change", options.onChange);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return element;
}

// Select element with options given as value and label pairs
export function selectBox(options: Array<[string, string]>, value: string, onChange: (value: string) => void, className = "kartoSelect"): HTMLSelectElement {
  const select = h("select", { className, onChange: () => onChange(select.value) }, options.map(([optionValue, label]) => {
    const option = h("option", { text: label, attributes: { value: optionValue } });
    if (optionValue === value) option.selected = true;
    return option;
  }));
  return select;
}

// Segmented toggle of mutually exclusive buttons, the disabled ones with an explaining title
export function segmented(options: Array<[string, string]>, value: string, onChange: (value: string) => void, disabled: ReadonlyMap<string, string> = new Map()): HTMLDivElement {
  const container = h("div", { className: "kartoSegmented", attributes: { role: "radiogroup" } });
  for (const [optionValue, label] of options) {
    const reason = disabled.get(optionValue);
    const button = h("button", { className: optionValue === value ? "isActive" : "", text: label, attributes: { type: "button", role: "radio", "aria-checked": String(optionValue === value), ...(reason ? { title: reason } : {}) } });
    button.disabled = reason !== undefined;
    button.addEventListener("click", () => {
      for (const sibling of Array.from(container.children)) {
        sibling.classList.remove("isActive");
        sibling.setAttribute("aria-checked", "false");
      }
      button.classList.add("isActive");
      button.setAttribute("aria-checked", "true");
      onChange(optionValue);
    });
    container.append(button);
  }
  return container;
}

// Labelled form row
export function fieldRow(label: string, control: Node): HTMLLabelElement {
  return h("label", { className: "kartoField" }, [h("span", { className: "kartoFieldLabel", text: label }), control]);
}

// Icon markup of the viewer buttons, the exported map has none and shows plain characters
export type ViewerIcons = Record<"zoomIn" | "zoomOut" | "zoomFit" | "swap" | "close", string>;

// Replace the character of a button by an icon hidden from screen readers, which read the label of the button
export function withIcon(button: HTMLButtonElement, icon: string | undefined): HTMLButtonElement {
  if (!icon) return button;
  button.innerHTML = icon;
  button.firstElementChild?.setAttribute("aria-hidden", "true");
  return button;
}
