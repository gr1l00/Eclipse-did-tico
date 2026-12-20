const SUBSCRIPT_RE = /(^|[^\p{L}\p{N}_])([A-Za-z])_([A-Za-z0-9áéíóúâêôãõ]+)(?=$|[^\p{L}\p{N}_])/gu;

/** Renderiza texto simples convertendo notações como v_x, v_y e H_máx em <sub>. */
export function setMathText(element, text) {
  if (!element) return;
  const source = String(text ?? '');
  SUBSCRIPT_RE.lastIndex = 0;
  if (!SUBSCRIPT_RE.test(source)) {
    element.textContent = source;
    return;
  }

  SUBSCRIPT_RE.lastIndex = 0;
  const frag = document.createDocumentFragment();
  let lastIndex = 0;
  let match;
  while ((match = SUBSCRIPT_RE.exec(source)) !== null) {
    const [, prefix, base, sub] = match;
    if (match.index > lastIndex) {
      frag.appendChild(document.createTextNode(source.slice(lastIndex, match.index)));
    }
    if (prefix) frag.appendChild(document.createTextNode(prefix));
    frag.appendChild(document.createTextNode(base));
    const subEl = document.createElement('sub');
    subEl.textContent = sub;
    frag.appendChild(subEl);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < source.length) {
    frag.appendChild(document.createTextNode(source.slice(lastIndex)));
  }
  element.replaceChildren(frag);
}
