const SVG_NS = 'http://www.w3.org/2000/svg';

let activeCleanup = null;

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Renders a temporary top-layer Spider-Man web overlay that grows with a subtle
 * twist from the web-shooter (`origin`) to fill the screen when switching to
 * dark, and retracts in reverse back into `origin` when switching to light.
 */
export function playSpiderWebTransition(origin, toDark) {
  // Cancel any in-flight overlay on rapid clicks
  activeCleanup?.();

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxR =
    Math.hypot(Math.max(origin.x, vw - origin.x), Math.max(origin.y, vh - origin.y)) * 1.15;

  const overlay = document.createElement('div');
  overlay.className = 'spider-web-overlay';
  overlay.setAttribute('popover', 'manual');
  overlay.setAttribute('aria-hidden', 'true');

  const svg = createSvgEl('svg', {
    viewBox: `0 0 ${vw} ${vh}`,
    width: '100%',
    height: '100%',
  });

  // Soft glow around the threads, in the theme colour
  const defs = createSvgEl('defs');
  const filter = createSvgEl('filter', {
    id: 'spider-web-glow',
    x: '-25%',
    y: '-25%',
    width: '150%',
    height: '150%',
  });
  filter.appendChild(createSvgEl('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '3.5', result: 'blur' }));
  const flood = createSvgEl('feFlood', { 'flood-opacity': '0.85', result: 'accentColor' });
  flood.style.floodColor = 'var(--accent)';
  filter.appendChild(flood);
  filter.appendChild(createSvgEl('feComposite', { in: 'accentColor', in2: 'blur', operator: 'in', result: 'accentGlow' }));
  const merge = createSvgEl('feMerge');
  merge.appendChild(createSvgEl('feMergeNode', { in: 'accentGlow' }));
  merge.appendChild(createSvgEl('feMergeNode', { in: 'SourceGraphic' }));
  filter.appendChild(merge);
  defs.appendChild(filter);
  svg.appendChild(defs);

  const webGroup = createSvgEl('g', { filter: 'url(#spider-web-glow)' });
  webGroup.style.transformOrigin = `${origin.x}px ${origin.y}px`;
  webGroup.style.willChange = 'transform, opacity';
  svg.appendChild(webGroup);

  const strandCount = 12;
  const angles = Array.from({ length: strandCount }, (_, i) => {
    const base = (i / strandCount) * Math.PI * 2;
    const jitter = (i % 2 === 0 ? 1 : -1) * 0.05;
    return base + jitter;
  });

  // The whole web is the theme colour. It is set through `style` so var() stays
  // live and follows the new theme. Both directions draw it over the dark side of
  // the switch, so it is lightened a little to stay bright there.
  const webColor = 'color-mix(in oklab, var(--accent) 80%, white)';
  const paint = (el, property) => {
    el.style[property] = webColor;
    return el;
  };

  // Radial web strands from origin to edge
  angles.forEach((angle, idx) => {
    const endX = origin.x + Math.cos(angle) * maxR;
    const endY = origin.y + Math.sin(angle) * maxR;
    const midR = maxR * 0.5;
    const bend = (idx % 2 === 0 ? 1 : -1) * 16;
    const ctrlX = origin.x + Math.cos(angle) * midR - Math.sin(angle) * bend;
    const ctrlY = origin.y + Math.sin(angle) * midR + Math.cos(angle) * bend;

    const strand = createSvgEl('path', {
      d: `M ${origin.x} ${origin.y} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`,
      fill: 'none',
      'stroke-width': idx % 2 === 0 ? '3.2' : '2.2',
      'stroke-linecap': 'round',
    });
    webGroup.appendChild(paint(strand, 'stroke'));
  });

  // Concentric spider-web arcs bowing inward between adjacent strands
  const ringRatios = [0.1, 0.22, 0.36, 0.52, 0.7, 0.9];
  ringRatios.forEach((ratio) => {
    const r = maxR * ratio;
    angles.forEach((a1, i) => {
      const a2 = angles[(i + 1) % angles.length];
      const x1 = origin.x + Math.cos(a1) * r;
      const y1 = origin.y + Math.sin(a1) * r;
      const x2 = origin.x + Math.cos(a2) * r;
      const y2 = origin.y + Math.sin(a2) * r;

      let midAngle = (a1 + a2) / 2;
      if (i === angles.length - 1) midAngle += Math.PI;
      const sagR = r * 0.84;
      const cx = origin.x + Math.cos(midAngle) * sagR;
      const cy = origin.y + Math.sin(midAngle) * sagR;

      const arc = createSvgEl('path', {
        d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
        fill: 'none',
        'stroke-width': '1.8',
        'stroke-opacity': '0.9',
        'stroke-linecap': 'round',
      });
      webGroup.appendChild(paint(arc, 'stroke'));
    });
  });

  // Outer glowing shockwave ring riding the theme boundary
  const ring = createSvgEl('circle', {
    cx: origin.x,
    cy: origin.y,
    r: maxR * 0.98,
    fill: 'none',
    'stroke-width': '2.2',
    'stroke-opacity': '0.55',
  });
  webGroup.appendChild(paint(ring, 'stroke'));

  // Web-shooter core flash at the button
  webGroup.appendChild(paint(createSvgEl('circle', { cx: origin.x, cy: origin.y, r: 10 }), 'fill'));

  overlay.appendChild(svg);
  document.body.appendChild(overlay);

  try {
    overlay.showPopover?.();
  } catch {
    // Fallback if popover API is unavailable
  }

  if (toDark) {
    webGroup.animate(
      [
        { transform: 'scale(0.02) rotate(-10deg)', opacity: 0 },
        { transform: 'scale(0.28) rotate(-6deg)', opacity: 1, offset: 0.18 },
        { transform: 'scale(1.03) rotate(0deg)', opacity: 0.95, offset: 0.78 },
        { transform: 'scale(1.06) rotate(2deg)', opacity: 0 },
      ],
      {
        duration: 680,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
  } else {
    // Start retracting smoothly first, then show the web clearly mid-pull
    webGroup.animate(
      [
        { transform: 'scale(1.04) rotate(2deg)', opacity: 0.15 },
        { transform: 'scale(0.86) rotate(0deg)', opacity: 0.95, offset: 0.14 },
        { transform: 'scale(0.24) rotate(-6deg)', opacity: 0.95, offset: 0.78 },
        { transform: 'scale(0.02) rotate(-10deg)', opacity: 0 },
      ],
      {
        duration: 680,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
  }

  let cleaned = false;
  let timer = null;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (timer !== null) window.clearTimeout(timer);
    if (activeCleanup === cleanup) activeCleanup = null;
    try {
      overlay.hidePopover?.();
    } catch {
      // ignore
    }
    overlay.remove();
  };

  activeCleanup = cleanup;
  timer = window.setTimeout(cleanup, 720);
  return cleanup;
}
