import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"BarberBook | Make time for a fresh cut",description:"Book a haircut in a few taps. Simple appointment management for independent barbers."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
