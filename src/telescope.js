// What one sees in the telescope of the observatory: the katana that falls towards the Earth, and the way to the main site.
/** The main site. shortcut: until the domains are changed it lives at its first address, then this is only https://vkeq.trade/. */
export const HOME = location.hostname === 'play.vkeq.trade' ? 'https://vkeq.trade/' : 'https://vkeq-home.vercel.app/';

export function showSky() {
  open(HOME, '_blank', 'noopener');
}
