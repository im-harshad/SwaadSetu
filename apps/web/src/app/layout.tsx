import type { Metadata } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/providers/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SwaadSetu — Har Table Par, Ek Naya Swaad Experience",
    template: "%s | SwaadSetu",
  },
  description:
    "SwaadSetu is a modern multi-tenant digital restaurant ordering, virtual waiter, and live kitchen operations platform.",
  keywords: [
    "SwaadSetu",
    "digital restaurant ordering",
    "QR table ordering",
    "kitchen display system",
    "restaurant SaaS",
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FCF9F4] text-[#1C1917] antialiased">
        <AuthProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </body>
    </html>
  );
}
