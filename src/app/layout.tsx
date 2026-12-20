import type { ReactNode } from "react";
import "../styles/global.css";

export const metadata = { title: "CLF Note" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}
