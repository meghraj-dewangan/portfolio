/** CSS variables that paint a platform logo in its own colours. */
export const brandStyle = ({ color, fill, on }) => ({
  '--brand': color,
  '--brand-fill': fill ?? color,
  '--brand-on': on ?? '#fff',
});
