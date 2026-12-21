import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
export const metadata = {
  title: "Your cart · Instamart | Patch prototype",
  description: "Plan late-night snacks with your essentials.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
