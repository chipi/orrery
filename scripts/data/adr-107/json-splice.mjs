// Replace, insert or delete one value in a JSON file's raw text by its path, leaving every other
// byte as it was: the mission files keep hand-chosen layouts (one-line waypoints, one-line event
// objects) that a JSON.stringify rewrite would expand (see scripts/lib/json-surgical.mjs).

/** Every member's key span and value span: [{path, keyStart, valueStart, valueEnd}]. */
export function scanMembers(raw) {
  const out = [];
  let i = 0;
  const ws = () => {
    while (i < raw.length && /\s/.test(raw[i])) i++;
  };
  const str = () => {
    const s = i;
    i++;
    while (raw[i] !== '"') i += raw[i] === '\\' ? 2 : 1;
    i++;
    return JSON.parse(raw.slice(s, i));
  };
  const value = (path) => {
    ws();
    const c = raw[i];
    if (c === '{') {
      i++;
      ws();
      if (raw[i] === '}') return void i++;
      for (;;) {
        ws();
        const keyStart = i;
        const k = str();
        ws();
        i++; // ':'
        ws();
        const valueStart = i;
        value([...path, k]);
        out.push({ path: [...path, k], keyStart, valueStart, valueEnd: i });
        ws();
        if (raw[i] === ',') {
          i++;
          continue;
        }
        i++; // '}'
        return;
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (raw[i] === ']') return void i++;
      for (let n = 0; ; n++) {
        value([...path, n]);
        ws();
        if (raw[i] === ',') {
          i++;
          continue;
        }
        i++; // ']'
        return;
      }
    }
    if (c === '"') return void str();
    while (i < raw.length && !/[,\]}\s]/.test(raw[i])) i++;
  };
  value([]);
  return out;
}

const indentAt = (raw, pos) => {
  const line = raw.lastIndexOf('\n', pos) + 1;
  return raw.slice(line, pos).match(/^\s*/)[0];
};
const serial = (v, indent) => JSON.stringify(v, null, 2).replace(/\n/g, `\n${indent}`);

/** Set `path` (array of keys) to `v`: replace its value, or add it as the last member of its
 *  parent object (which must exist). */
export function spliceSet(raw, path, v) {
  const ms = scanMembers(raw);
  const key = JSON.stringify(path);
  const m = ms.find((x) => JSON.stringify(x.path) === key);
  if (m) return raw.slice(0, m.valueStart) + serial(v, indentAt(raw, m.keyStart)) + raw.slice(m.valueEnd);
  const parentPath = JSON.stringify(path.slice(0, -1));
  const parentEnd =
    path.length === 1
      ? raw.lastIndexOf('}')
      : (() => {
          const p = ms.find((x) => JSON.stringify(x.path) === parentPath);
          if (!p) throw new Error(`no parent for ${path.join('.')}`);
          return p.valueEnd - 1;
        })();
  // The parent's last member (or its opening brace) ends where the new one goes after a comma.
  const siblings = ms.filter(
    (x) => x.path.length === path.length && JSON.stringify(x.path.slice(0, -1)) === parentPath,
  );
  const last = siblings.reduce((a, b) => (b.valueEnd > (a?.valueEnd ?? -1) ? b : a), null);
  const indent = last ? indentAt(raw, last.keyStart) : indentAt(raw, parentEnd) + '  ';
  const ins = `${last ? ',' : ''}\n${indent}${JSON.stringify(path.at(-1))}: ${serial(v, indent)}`;
  const at = last ? last.valueEnd : raw.lastIndexOf('{', parentEnd) + 1;
  const rest = raw.slice(at);
  return raw.slice(0, at) + ins + (last ? '' : `\n${indentAt(raw, parentEnd)}`) + rest;
}

/** Remove the member at `path` with its separating comma. */
export function spliceDelete(raw, path) {
  const ms = scanMembers(raw);
  const key = JSON.stringify(path);
  const m = ms.find((x) => JSON.stringify(x.path) === key);
  if (!m) return raw;
  // Take the comma before the member (or after it when it is the first one).
  let s = m.keyStart;
  let e = m.valueEnd;
  let p = s - 1;
  while (/\s/.test(raw[p])) p--;
  if (raw[p] === ',') s = p;
  else {
    let q = e;
    while (/\s/.test(raw[q])) q++;
    if (raw[q] === ',') e = q + 1;
    while (/[ \t]/.test(raw[e]) || raw[e] === '\n') e++;
    return raw.slice(0, s) + raw.slice(e);
  }
  return raw.slice(0, s) + raw.slice(e);
}
