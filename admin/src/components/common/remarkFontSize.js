const SIZE_OPEN_RE = /\[size=(\d{1,3})px\]/g;
const SIZE_CLOSE = '[/size]';
const clampSize = (raw) => Math.min(72, Math.max(10, Number(raw)));

function makeSpanNode(px, children) {
  return {
    type: 'textSize',
    data: {
      hName: 'span',
      hProperties: { style: `font-size: ${px}px; line-height: 1.45;` },
    },
    children,
  };
}

function splitTextNode(text) {
  const regex = /\[size=(\d{1,3})px\]([\s\S]*?)\[\/size\]/g;
  const out = [];
  let last = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) {
      out.push({ type: 'text', value: text.slice(last, match.index) });
    }
    const px = clampSize(match[1]);
    out.push(makeSpanNode(px, [{ type: 'text', value: match[2] }]));
    last = match.index + match[0].length;
  }

  if (out.length === 0) return null;
  if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
  return out;
}

function transformChildren(children) {
  // First pass: expand inline [size=Npx]...[/size] within single text nodes
  const expanded = [];
  for (const child of children) {
    if (child.children) child.children = transformChildren(child.children);
    if (child.type === 'text') {
      const split = splitTextNode(child.value);
      if (split) {
        expanded.push(...split);
        continue;
      }
    }
    expanded.push(child);
  }

  // Second pass: handle [size=Npx]...[/size] spanning across formatted nodes (e.g. **bold**)
  const result = [];
  let i = 0;
  while (i < expanded.length) {
    const node = expanded[i];
    if (node.type === 'text') {
      SIZE_OPEN_RE.lastIndex = 0;
      const openMatch = SIZE_OPEN_RE.exec(node.value);
      if (openMatch) {
        const before = node.value.slice(0, openMatch.index);
        const afterOpen = node.value.slice(openMatch.index + openMatch[0].length);
        const px = clampSize(openMatch[1]);

        let closeIdx = -1;
        let closeOffset = -1;
        for (let j = i + 1; j < expanded.length; j += 1) {
          if (expanded[j].type === 'text') {
            const idx = expanded[j].value.indexOf(SIZE_CLOSE);
            if (idx !== -1) {
              closeIdx = j;
              closeOffset = idx;
              break;
            }
          }
        }

        if (closeIdx !== -1) {
          if (before) result.push({ type: 'text', value: before });
          const inner = [];
          if (afterOpen) inner.push({ type: 'text', value: afterOpen });
          for (let j = i + 1; j < closeIdx; j += 1) inner.push(expanded[j]);
          const closeText = expanded[closeIdx].value;
          const beforeClose = closeText.slice(0, closeOffset);
          const afterClose = closeText.slice(closeOffset + SIZE_CLOSE.length);
          if (beforeClose) inner.push({ type: 'text', value: beforeClose });

          result.push(makeSpanNode(px, inner));
          if (afterClose) {
            expanded[closeIdx] = { type: 'text', value: afterClose };
            i = closeIdx;
          } else {
            i = closeIdx + 1;
          }
          continue;
        }
      }
    }
    result.push(node);
    i += 1;
  }

  return result;
}

export function remarkFontSize() {
  return (tree) => {
    if (tree?.children) tree.children = transformChildren(tree.children);
  };
}
