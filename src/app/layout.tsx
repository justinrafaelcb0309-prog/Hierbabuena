import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Hierbabuena · Invernadero inteligente', description: 'Tablero de monitoreo de la zona de hierbabuena. Demostración con datos simulados.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
