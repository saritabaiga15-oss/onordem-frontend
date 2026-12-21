import { useState, useEffect } from "react";
import { useWindowDimensions, Platform } from "react-native";

export type NavMode = "bottom" | "rail" | "sidebar";

export const BREAKPOINTS = {
  mobileMax: 767,
  tabletMin: 768,
  tabletMax: 1023,
  laptopMin: 1024,
  laptopMax: 1439,
  wideMin: 1280,
  largeDesktopMin: 1440,
} as const;

export interface ResponsiveInfo {
  width: number;
  height: number;
  /** 320px–767px */
  isMobile: boolean;
  /** 768px–1023px */
  isTablet: boolean;
  /** 1024px–1439px */
  isLaptop: boolean;
  /** 1024px and above (laptop, desktop, large desktop) */
  isDesktop: boolean;
  /** 1280px and above */
  isWide: boolean;
  /** 1440px and above */
  isLargeDesktop: boolean;
  /** True when viewport width exceeds height */
  isLandscape: boolean;
  isWeb: boolean;
  isMounted: boolean;
  /** Navigation chrome mode: bottom bar on mobile, compact rail on tablet, full sidebar on laptop/desktop */
  navMode: NavMode;
  sidebarWidth: number;
  /** Show optional right companion column on wide desktop layouts (>= 1280px) */
  showRightPanel: boolean;
  contentMaxWidth: number;
  horizontalPadding: number;
  columns: number;
}

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isWeb = Platform.OS === "web";

  // During SSR or before client hydration completes on web,
  // enforce a stable mobile baseline (375x812) so SSR static HTML matches initial client DOM.
  // After hydration mount, useEffect sets isMounted = true, smoothly activating the real viewport size.
  const effectiveWidth = isWeb && !isMounted ? 375 : width;
  const effectiveHeight = isWeb && !isMounted ? 812 : height;

  const isMobile = effectiveWidth < BREAKPOINTS.tabletMin;
  const isTablet =
    effectiveWidth >= BREAKPOINTS.tabletMin &&
    effectiveWidth < BREAKPOINTS.laptopMin;
  const isLaptop =
    effectiveWidth >= BREAKPOINTS.laptopMin &&
    effectiveWidth < BREAKPOINTS.largeDesktopMin;
  const isDesktop = effectiveWidth >= BREAKPOINTS.laptopMin;
  const isWide = effectiveWidth >= BREAKPOINTS.wideMin;
  const isLargeDesktop = effectiveWidth >= BREAKPOINTS.largeDesktopMin;
  const isLandscape = effectiveWidth > effectiveHeight;

  const navMode: NavMode = isMobile ? "bottom" : isTablet ? "rail" : "sidebar";
  const sidebarWidth = navMode === "sidebar" ? 248 : navMode === "rail" ? 84 : 0;
  const showRightPanel = effectiveWidth >= BREAKPOINTS.wideMin;

  const contentMaxWidth = isLargeDesktop
    ? 1480
    : isDesktop
      ? 1200
      : isTablet
        ? 920
        : effectiveWidth;
  const horizontalPadding = isLargeDesktop
    ? 36
    : isDesktop
      ? 28
      : isTablet
        ? 24
        : 16;
  const columns = isLargeDesktop ? 3 : isDesktop ? 3 : isTablet ? 2 : 1;

  return {
    width: effectiveWidth,
    height: effectiveHeight,
    isMobile,
    isTablet,
    isLaptop,
    isDesktop,
    isWide,
    isLargeDesktop,
    isLandscape,
    isWeb,
    isMounted,
    navMode,
    sidebarWidth,
    showRightPanel,
    contentMaxWidth,
    horizontalPadding,
    columns,
  };
}
