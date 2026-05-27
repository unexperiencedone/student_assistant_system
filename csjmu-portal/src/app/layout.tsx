import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSJMU Assistant | AI Student Portal",
  description: "Academic superpowers at your fingertips. Track attendance, prepare for exams with AI mock tests, and get real-time syllabus answers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-body-md text-on-surface selection:bg-primary/30 min-h-screen flex flex-col antialiased">
        <div className="mesh-gradient" />
        {children}
      </body>
    </html>
  );
}
