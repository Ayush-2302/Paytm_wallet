import type { ScreenTab } from "./client-types";

export const SCREEN_ROUTES: Record<ScreenTab, string> = {
  dashboard: "/",
  wallet: "/wallet",
  income: "/income",
  forecast: "/forecast",
  pockets: "/pockets",
  pay: "/pay",
  bfsi: "/services",
  platform: "/platform",
};

export function getScreenFromPathname(pathname: string): ScreenTab {
  if (pathname.startsWith("/wallet")) return "wallet";
  if (pathname.startsWith("/income")) return "income";
  if (pathname.startsWith("/forecast")) return "forecast";
  if (pathname.startsWith("/pockets")) return "pockets";
  if (pathname.startsWith("/pay")) return "pay";
  if (pathname.startsWith("/services") || pathname.startsWith("/bfsi")) {
    return "bfsi";
  }
  if (pathname.startsWith("/platform")) return "platform";
  return "dashboard";
}
