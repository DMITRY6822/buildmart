const paths = {
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z',
  cart: 'M2 3h3l3 13h11l2-9H6 M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0 M20 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
  menu: 'M4 6h16M4 12h16M4 18h16',
  filter: 'M3 5h8m4 0h6M3 12h3m4 0h11M3 19h11m4 0h3M12 3v4M7 10v4M15 17v4',
  check: 'M4 12l5 5L20 6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  box: 'M12 2 2.5 7v10l9.5 5 9.5-5V7zM3 7l9 5 9-5M12 12v10M7 5l10 5',
  shield: 'M12 2 4 5v7c0 5 4 8 8 10 4-2 8-5 8-10V5z',
  truck:
    'M3 18H1V4h13v14H7M14 9h4l4 5v4h-1m-4 0h-3M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  mail: 'M2 5h20v14H2zM2 6l10 7L22 6',
  star: 'M12 2l3.1 6.4 7 1-5.1 5 1.2 7L12 18l-6.2 3.4 1.2-7-5.1-5 7-1z',
}

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
