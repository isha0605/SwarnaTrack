import 'bootstrap/dist/css/bootstrap.min.css';
import './globals.css';

export const metadata = {
  title: 'SwarnaTrack — Jewellery CRM & Inventory',
  description: 'CRM and inventory for Indian gold jewellery shops',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
