import { useEffect, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";

const MOBILE_UA_REGEX =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i;

function detectMobileWebBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return true;
  }
  const nav = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (nav.userAgentData?.mobile === true) {
    return true;
  }
  if (MOBILE_UA_REGEX.test(nav.userAgent || "")) {
    return true;
  }
  // iPadOS 13+ reports "MacIntel" in navigator.platform with touch points > 1.
  if (nav.platform === "MacIntel" && (nav.maxTouchPoints ?? 0) > 1) {
    return true;
  }
  return false;
}

/**
 * QR Scanner is only available on desktop/laptop web browsers.
 * Returns false on native iOS/Android apps, mobile browsers, and narrow mobile viewports.
 * Starts false on initial render to keep SSR hydration consistent.
 */
export function useCanUseQrScanner(): boolean {
  const { width } = useWindowDimensions();
  const [isDesktopBrowser, setIsDesktopBrowser] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") {
      setIsDesktopBrowser(false);
      return;
    }

    const update = () => {
      const isMobileUa = detectMobileWebBrowser();
      const viewportWidth = window.innerWidth || width;
      setIsDesktopBrowser(!isMobileUa && viewportWidth >= 768);
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [width]);

  return Platform.OS === "web" && isDesktopBrowser;
}
