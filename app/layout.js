import './globals.css';
import Shell from '@/components/Shell';

export const metadata = {
  title: 'Black School Community of MAN1TA',
  description: 'Komunitas anonim yang dibuat oleh siswa, dan untuk siswa.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/ikon.png', apple: '/ikon.png' },
  appleWebApp: {
    capable: true,
    title: 'BSC MAN1TA',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport = { themeColor: '#000000', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return <html lang="id"><body><Shell>{children}</Shell></body></html>;
}
