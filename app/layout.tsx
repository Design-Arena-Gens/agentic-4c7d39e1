export const metadata = {
  title: "Per-nefer Workshop ? Cinematic Scene",
  description: "Dim torchlit Egyptian embalming scene with smoke and hieroglyphs"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0a0a0a", color: "#e6e0d6" }}>{children}</body>
    </html>
  );
}
