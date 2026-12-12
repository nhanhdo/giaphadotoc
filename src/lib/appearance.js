export const accentColors = [
  ['#0f766e', 'Xanh ngọc'], ['#1b4332', 'Xanh đậm'],
  ['#2563eb', 'Xanh lam'], ['#c2410c', 'Cam'],
  ['#7c3aed', 'Tím'], ['#047857', 'Ngọc lục bảo'],
  ['#3f6212', 'Xanh lá'], ['#be123c', 'Đỏ hồng'],
];

export function applyAccent(value) {
  const color = /^#[0-9a-f]{6}$/i.test(value || '') ? value : accentColors[0][0];
  document.documentElement.style.setProperty('--chosen-accent', color);
  document.documentElement.dataset.accent = color;
  return color;
}
