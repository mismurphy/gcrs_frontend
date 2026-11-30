// Dark blue + orange palette. The navy table header matches the rest of the app.
export const COLORS = {
  blue: '#254a77',
  blueMid: '#3f6ea8',
  blueLight: '#8fb0d6',
  orange: '#ff9800',
  orangeDark: '#e65100',
  red: '#c62828',
  navy: '#2c3e50',
  text: '#1d2630',
  muted: '#8996a4',
  border: '#dbe0e5',
  grid: '#eef1f4',
  neutral: '#bec8d0'
};

// onKeyDown for every qty / rate / amount box: digits and one decimal point only.
const NUMBER_CONTROL_KEYS = ['Backspace', 'Delete', 'Tab', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
export const onlyNumberKeys = (e) => {
  if (e.ctrlKey || e.metaKey || NUMBER_CONTROL_KEYS.includes(e.key)) return;
  if (/^[0-9]$/.test(e.key)) return;
  if (e.key === '.' && !String(e.currentTarget.value || '').includes('.')) return;
  e.preventDefault();
};
