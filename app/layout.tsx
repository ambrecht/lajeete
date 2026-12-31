import type {Metadata} from "next";
import "./globals.css";

export const metadata:Metadata={
  title:"Photographia Mortalis — The Spatial Photographic Cinema Engine",
  description:"An independent photographic cinema and spatial storytelling instrument."
};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
  return <html lang="en"><body>{children}</body></html>;
}
