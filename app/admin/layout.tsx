import { adminSans as sans, adminSerif as serif } from "../fonts";
import "./admin-theme.css";

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className={`hl-admin ${sans.variable} ${serif.variable}`}>{children}</div>;
}
