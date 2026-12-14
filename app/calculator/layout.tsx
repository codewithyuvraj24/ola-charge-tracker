import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Charge cost calculator — Ola Charge Tracker",
  description:
    "Work out what one charge costs in rupees: battery %, electricity rate (or your real bill), charger loss and petrol comparison with your city's numbers.",
};

export default function CalculatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
