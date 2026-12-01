export default function manifest() {
  return {
    id: '/',
    name: 'Black School Community of MAN1TA',
    short_name: 'BSC MAN1TA',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/ikon.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/ikon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
