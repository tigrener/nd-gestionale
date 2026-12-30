// Pezzi piccoli usati da tutte le schermate del cliente.
/** crea un elemento: h("p", { class: "x", onclick: f }, "testo", altroElemento). Il testo resta testo: niente HTML dai dati. */
export const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v); } for (const x of kids.flat()) e.append(x instanceof Node ? x : document.createTextNode(String(x))); return e; };
export const fmt = (n) => String(Math.trunc(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
