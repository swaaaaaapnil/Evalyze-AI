import "./globals.css";
import { DM_Sans, Lora } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider"
import { ClerkProvider} from '@clerk/nextjs'
import { dark } from '@clerk/ui/themes'
import Header from "@/components/header";
import { checkUser } from "@/lib/checkUser";
import { Toaster } from "@/components/ui/sonner";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
})

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
})

export const metadata = {
  title: "Evalyze AI",
  description: "Evalyze AI",
};

export default async function RootLayout({ children }) {
  await checkUser();

  return (
    <ClerkProvider appearance={{
    theme: dark,
  }}>
    <html
      lang="en"
      suppressHydrationWarning
    >
      <body className={`${lora.variable} ${dmSans.variable} font-sans`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          {/* Header */}
          <Header />
          <main className="min-h-screen">
            {children}
          </main>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
    </ClerkProvider>
  );
}
