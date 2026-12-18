import './globals.css';

export const metadata = {
  title: 'Ditekel Mesi – Kelompok 2',
  description: 'Ditekel Mesi: pemesanan dealer & pelacakan pengiriman (latihan Secure SDLC, data fiktif)',
  robots: { index: false, follow: false }
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
