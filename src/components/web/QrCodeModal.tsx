import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  Animated,
  Easing,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import jsQR from "jsqr";
import QRCodeSvg from "./QRCodeSvg";
import { useCanUseQrScanner } from "@/hooks/useQrScannerAvailability";
import { languageService, useLanguage, useT } from "@/i18n";
import {
  extractLanguageFromPath,
  GLOBAL_HONODEM_ORIGIN,
  stripLanguagePrefix,
} from "@/utils/i18nRouting";

interface QrCodeModalProps {
  visible: boolean;
  onClose: () => void;
  appUrl?: string;
  initialTab?: "show" | "scan";
}

export default function QrCodeModal({
  visible,
  onClose,
  appUrl = GLOBAL_HONODEM_ORIGIN,
  initialTab = "show",
}: QrCodeModalProps) {
  const t = useT();
  const activeLanguage = useLanguage();
  const canUseQrScanner = useCanUseQrScanner();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isCompactPhone = width < 768 && height < 760;
  const qrSize = isCompactPhone
    ? Math.max(132, Math.min(180, width - 110, height * 0.24))
    : Math.max(150, Math.min(205, width - 80, height * 0.27));
  const [tabOverride, setTabOverride] = useState<"show" | "scan" | null>(null);
  const activeTab = canUseQrScanner ? (tabOverride ?? initialTab) : "show";
  const [linkTarget, setLinkTarget] = useState<"register" | "home" | "onboarding">("register");
  const [copied, setCopied] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const computedQrUrl = `${(appUrl || GLOBAL_HONODEM_ORIGIN).replace(/\/+$/, "")}/${activeLanguage}/${linkTarget}`;

  const videoRef = useRef<any>(null);
  const streamRef = useRef<any>(null);
  const scanIntervalRef = useRef<any>(null);
  const fileInputRef = useRef<any>(null);
  const cameraCaptureInputRef = useRef<any>(null);
  const canvasRef = useRef<any>(null);
  const cropCanvasRef = useRef<any>(null);
  const isScanningRef = useRef(false);

  // Laser scan line animation
  const laserAnim = useMemo(() => new Animated.Value(0), []);

  const stopCameraTracks = useCallback(() => {
    isScanningRef.current = false;
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track: any) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleScanDetected = useCallback((decodedText: string) => {
    setScanResult(decodedText);
    stopCameraTracks();

    // Auto navigate to any Honodem / local / language-prefixed URL or path
    setTimeout(() => {
      onClose();
      let pathname = decodedText.trim();
      let isExternal = false;
      if (pathname.startsWith("http://") || pathname.startsWith("https://")) {
        try {
          const parsed = new URL(pathname);
          const host = parsed.hostname.toLowerCase();
          const isHonodemOrLocal =
            host.includes("honodem") ||
            host.includes("onodem") ||
            host === "localhost" ||
            host === "127.0.0.1" ||
            /^192\.168\.|^10\.|^172\./.test(host);
          if (isHonodemOrLocal) {
            pathname = parsed.pathname || "/home";
          } else {
            isExternal = true;
          }
        } catch {
          // treat as path
        }
      }

      if (isExternal) {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.href = decodedText;
        }
        return;
      }

      const detectedLang = extractLanguageFromPath(pathname);
      if (detectedLang) {
        void languageService.set(detectedLang);
      }

      const clean = stripLanguagePrefix(pathname);
      if (clean === "/" || clean === "") {
        router.push((detectedLang ? `/${detectedLang}/home` : "/home") as never);
      } else {
        const target = detectedLang ? `/${detectedLang}${clean}` : clean;
        router.push(target as never);
      }
    }, 750);
  }, [onClose, stopCameraTracks]);

  const startScanningLoop = useCallback(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }

    if (!canvasRef.current) {
      canvasRef.current = document.createElement("canvas");
    }
    if (!cropCanvasRef.current) {
      cropCanvasRef.current = document.createElement("canvas");
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const cropCanvas = cropCanvasRef.current;
    const cropCtx = cropCanvas.getContext("2d", { willReadFrequently: true });

    // Check for native BarcodeDetector API support
    const hasBarcodeDetector = "BarcodeDetector" in window;
    let detector: any = null;
    if (hasBarcodeDetector) {
      try {
        detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
      } catch {
        detector = null;
      }
    }

    scanIntervalRef.current = setInterval(async () => {
      if (isScanningRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
        return;
      }

      isScanningRef.current = true;
      try {
        // Try native BarcodeDetector first if available
        if (detector) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              handleScanDetected(barcodes[0].rawValue);
              return;
            }
          } catch {
            // fall through to jsQR
          }
        }

        // Universal Pure-JS jsQR decoder (downscaled for speed + center crop for small QR codes)
        if (ctx) {
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          const scale = Math.min(1, 640 / Math.max(vw, vh));
          const sw = Math.max(1, Math.round(vw * scale));
          const sh = Math.max(1, Math.round(vh * scale));
          if (canvas.width !== sw || canvas.height !== sh) {
            canvas.width = sw;
            canvas.height = sh;
          }
          ctx.drawImage(video, 0, 0, sw, sh);
          const imageData = ctx.getImageData(0, 0, sw, sh);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth",
          });
          if (code && code.data) {
            handleScanDetected(code.data);
            return;
          }

          // Center viewfinder crop pass at native resolution when full frame misses
          if (cropCtx && Math.min(vw, vh) >= 320) {
            const side = Math.min(480, Math.round(Math.min(vw, vh) * 0.65));
            const sx = Math.max(0, Math.round((vw - side) / 2));
            const sy = Math.max(0, Math.round((vh - side) / 2));
            if (cropCanvas.width !== side || cropCanvas.height !== side) {
              cropCanvas.width = side;
              cropCanvas.height = side;
            }
            cropCtx.drawImage(video, sx, sy, side, side, 0, 0, side, side);
            const cropData = cropCtx.getImageData(0, 0, side, side);
            const cropCode = jsQR(cropData.data, cropData.width, cropData.height, {
              inversionAttempts: "attemptBoth",
            });
            if (cropCode && cropCode.data) {
              handleScanDetected(cropCode.data);
            }
          }
        }
      } catch {
        // Frame pass
      } finally {
        isScanningRef.current = false;
      }
    }, 220);
  }, [handleScanDetected]);

  const startCamera = useCallback(async () => {
    if (Platform.OS !== "web") {
      setCameraError("Camera scanning in this popup is supported on web browsers. You can upload a QR image below.");
      setCameraActive(false);
      return;
    }
    try {
      setCameraError(null);
      setScanResult(null);
      if (typeof window !== "undefined" && window.isSecureContext === false) {
        setCameraError("Live camera requires HTTPS or localhost. Use 'Take Photo of QR' or 'Upload QR Image' below.");
        setCameraActive(false);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute("playsinline", "true");
          videoRef.current.muted = true;
          videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
        startScanningLoop();
      } else {
        setCameraError("Live camera is unavailable here. Use 'Take Photo of QR' or 'Upload QR Image' below.");
      }
    } catch (err: any) {
      const name = err?.name || "";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError("No camera found on this device. Upload a QR image below.");
      } else if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraError("Camera permission denied. Allow camera access or upload a QR image below.");
      } else {
        setCameraError("Could not start live camera. Try 'Take Photo of QR' or upload an image below.");
      }
      setCameraActive(false);
    }
  }, [startScanningLoop]);

  useEffect(() => {
    if (visible && initialTab === "scan") {
      const timer = setTimeout(() => {
        void startCamera();
      }, 0);
      return () => clearTimeout(timer);
    }
    return () => {
      stopCameraTracks();
    };
  }, [visible, initialTab, startCamera, stopCameraTracks]);

  useEffect(() => {
    return () => {
      stopCameraTracks();
    };
  }, [stopCameraTracks]);

  useEffect(() => {
    if (Platform.OS !== "web" || !cameraActive || activeTab !== "scan") return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      video.setAttribute("playsinline", "true");
      video.muted = true;
      video.play().catch(() => {});
    }
  }, [cameraActive, activeTab]);

  // Laser sweep animation loop
  useEffect(() => {
    if (cameraActive) {
      const sweep = Animated.loop(
        Animated.sequence([
          Animated.timing(laserAnim, {
            toValue: 1,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(laserAnim, {
            toValue: 0,
            duration: 1800,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: Platform.OS !== "web",
          }),
        ])
      );
      sweep.start();
      return () => sweep.stop();
    }
  }, [cameraActive, laserAnim]);

  const handleTabChange = (tab: "show" | "scan") => {
    if (tab === "scan") {
      setTabOverride("scan");
      void startCamera();
    } else {
      stopCameraTracks();
      setTabOverride("show");
    }
  };

  const handleClose = () => {
    stopCameraTracks();
    setTabOverride(null);
    setScanResult(null);
    setCameraError(null);
    onClose();
  };

  const handleCopy = async () => {
    try {
      if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.clipboard) {
        setActionError("Copy isn't available in this browser.");
        return;
      }
      await navigator.clipboard.writeText(computedQrUrl);
      setActionError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError("Couldn't copy the link. Please try again.");
    }
  };

  const handleShare = async () => {
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.share) {
      await handleCopy();
      return;
    }

    try {
      await navigator.share({
        title: "Honour Your Mentor",
        text: "Open Honodem on your phone — create an account or explore tributes.",
        url: computedQrUrl,
      });
      setActionError(null);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setActionError("Couldn't open sharing. You can copy the link instead.");
    }
  };

  const handleFileUpload = async (event: any) => {
    const file = event.target?.files?.[0];
    if (event.target) {
      event.target.value = "";
    }
    if (!file) return;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        const img = new (window as any).Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          try {
            const rawW = img.naturalWidth || img.width;
            const rawH = img.naturalHeight || img.height;
            const scale = Math.min(1, 1000 / Math.max(rawW, rawH, 1));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(rawW * scale));
            canvas.height = Math.max(1, Math.round(rawH * scale));
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.fillStyle = "#FFFFFF";
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "attemptBoth",
              });
              if (code && code.data) {
                handleScanDetected(code.data);
                URL.revokeObjectURL(objectUrl);
                return;
              }
            }
          } catch (e) {
            console.error("QR decode error:", e);
          }
          URL.revokeObjectURL(objectUrl);
          setScanResult(`Image loaded (${file.name}), but no QR code found.`);
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          setScanResult(`Could not read image ${file.name}.`);
        };
        img.src = objectUrl;
        return;
      } catch (err: any) {
        console.error("File upload error:", err);
      }
    }
    setScanResult(`Image loaded: ${file.name}`);
  };

  const translateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 190],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top + 10, 14),
            paddingBottom: Math.max(insets.bottom + 10, 14),
          },
        ]}
      >
        <View style={styles.card}>
          <TouchableOpacity
            onPress={handleClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Close app install popup"
          >
            <Ionicons name="close" size={21} color="#A1A1A1" />
          </TouchableOpacity>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              isCompactPhone && styles.contentCompact,
              { paddingBottom: Math.max(insets.bottom + 12, 18) },
            ]}
          >
            {activeTab === "show" ? (
              <View style={styles.installContent}>
                <Text style={[styles.installTitle, isCompactPhone && styles.installTitleCompact]}>
                  Open Honodem on{"\n"}Your Phone
                </Text>
                <Text style={styles.installSubtitle}>
                  Scan with your phone’s camera to sign in, create an account, or install the app.
                </Text>

                {/* Destination Selector */}
                <View style={styles.targetRow}>
                  {(
                    [
                      { id: "register", label: t("qr.openAccount") },
                      { id: "home", label: t("qr.openHome") },
                      { id: "onboarding", label: "Install App" },
                    ] as const
                  ).map((opt) => {
                    const active = linkTarget === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setLinkTarget(opt.id)}
                        style={[styles.targetChip, active && styles.targetChipActive]}
                        activeOpacity={0.8}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[styles.targetChipText, active && styles.targetChipTextActive]}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={[styles.qrWrapper, isCompactPhone && styles.qrWrapperCompact]}>
                  <QRCodeSvg
                    value={computedQrUrl}
                    size={qrSize}
                    color="#000000"
                    backgroundColor="#FFFFFF"
                  />
                </View>

                <Text style={styles.qrUrlPreview} numberOfLines={1}>
                  {computedQrUrl}
                </Text>

                <View style={styles.linkActions}>
                  <TouchableOpacity
                    style={styles.sendLinkBtn}
                    onPress={handleShare}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <Ionicons name="paper-plane-outline" size={16} color="#111111" />
                    <Text style={styles.sendLinkBtnText}>Send link to my phone</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.copyLinkBtn}
                    onPress={handleCopy}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={copied ? "checkmark" : "copy-outline"}
                      size={16}
                      color={copied ? "#8FF0C6" : "#FFFFFF"}
                    />
                    <Text style={styles.copyLinkBtnText}>{copied ? "Copied!" : "Copy link"}</Text>
                  </TouchableOpacity>
                </View>

                {actionError && <Text style={styles.actionError}>{actionError}</Text>}

                {canUseQrScanner && (
                  <TouchableOpacity
                    style={styles.scannerLink}
                    onPress={() => handleTabChange("scan")}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                  >
                    <Ionicons name="scan-outline" size={15} color="#8FF0C6" />
                    <Text style={styles.scannerLinkText}>
                      Scan a QR code using this device
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.tabContent}>
                <TouchableOpacity
                  style={styles.backToQr}
                  onPress={() => handleTabChange("show")}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Ionicons name="arrow-back" size={15} color="#FFB899" />
                  <Text style={styles.backToQrText}>Back to app link</Text>
                </TouchableOpacity>
                <Text style={styles.scanTitle}>Scan a mentor QR code</Text>
                <Text style={styles.instruction}>
                  Point your camera at a Mentor Card or Tribute QR code to open it instantly.
                </Text>

                {/* Camera Viewport */}
                <View style={styles.scannerBox}>
                  {Platform.OS === "web" && (
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: 220,
                        objectFit: "cover",
                        borderRadius: 14,
                        backgroundColor: "#09090B",
                        opacity: cameraActive ? 1 : 0,
                        pointerEvents: "none",
                      }}
                    />
                  )}

                  {!cameraActive && (
                    <View style={styles.scannerPlaceholder}>
                      <View style={styles.cameraIconHalo}>
                        <Ionicons name="camera-outline" size={36} color="#FFFFFF" />
                      </View>
                      <Text style={styles.cameraPlaceholderText}>
                        {cameraError || "Ready to scan QR codes with your webcam or camera."}
                      </Text>
                      <TouchableOpacity style={styles.startCameraBtn} onPress={startCamera} activeOpacity={0.85}>
                        <Ionicons name="videocam" size={16} color="#09090B" />
                        <Text style={styles.startCameraBtnText}>Start Camera Scanner</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {cameraActive && (
                    <>
                      {/* Targeting Corners */}
                      <View style={styles.viewfinderFrame}>
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />
                      </View>

                      {/* Animated Neon Laser Bar */}
                      <Animated.View
                        style={[
                          styles.laserLine,
                          {
                            transform: [{ translateY }],
                          },
                        ]}
                      />
                    </>
                  )}
                </View>

                {scanResult && (
                  <View style={styles.scanSuccessBanner}>
                    <Ionicons name="checkmark-circle" size={18} color="#34D399" />
                    <Text style={styles.scanSuccessText} numberOfLines={1}>
                      Found: {scanResult}
                    </Text>
                  </View>
                )}

                {cameraActive ? (
                  <TouchableOpacity style={styles.stopCameraBtn} onPress={stopCameraTracks} activeOpacity={0.8}>
                    <Ionicons name="stop-circle-outline" size={16} color="#F87171" />
                    <Text style={styles.stopCameraBtnText}>Stop Camera</Text>
                  </TouchableOpacity>
                ) : (
                  // File upload fallback if webcam is blocked or user has an image
                  Platform.OS === "web" && (
                    <View style={styles.uploadRow}>
                      <input
                        ref={cameraCaptureInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: "none" }}
                        onChange={handleFileUpload}
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleFileUpload}
                      />
                      <TouchableOpacity
                        style={styles.uploadBtn}
                        onPress={() => cameraCaptureInputRef.current?.click()}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="camera-outline" size={15} color="#A1A1AA" />
                        <Text style={styles.uploadBtnText}>Take Photo of QR</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.uploadBtn}
                        onPress={() => fileInputRef.current?.click()}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="image-outline" size={15} color="#A1A1AA" />
                        <Text style={styles.uploadBtnText}>Upload QR Image</Text>
                      </TouchableOpacity>
                    </View>
                  )
                )}

                {/* Quick Shortcuts */}
                <View style={styles.demoScanRow}>
                  <Text style={styles.demoScanTitle}>Or jump directly to:</Text>
                  <View style={styles.demoButtons}>
                    <TouchableOpacity
                      style={styles.demoBtn}
                      onPress={() => {
                        onClose();
                        router.push(`/${activeLanguage}/register` as never);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="person-add-outline" size={14} color="#8FF0C6" />
                      <Text style={styles.demoBtnText}>{t("qr.openAccount")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.demoBtn}
                      onPress={() => {
                        onClose();
                        router.push(`/${activeLanguage}/kindness` as never);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="videocam-outline" size={14} color="#FFD60A" />
                      <Text style={styles.demoBtnText}>{t("nav.kindness")}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.demoBtn}
                      onPress={() => {
                        onClose();
                        router.push(`/${activeLanguage}/donate` as never);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="medkit-outline" size={14} color="#FFB899" />
                      <Text style={styles.demoBtnText}>{t("nav.donate")}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
    justifyContent: "center",
    alignItems: "center",
    padding: 14,
  },
  card: {
    position: "relative",
    backgroundColor: "#171717",
    borderRadius: 28,
    width: "100%",
    maxWidth: 560,
    maxHeight: "92%",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#303030",
    boxShadow: "0px 16px 32px rgba(0, 0, 0, 0.5)",
  },
  closeBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#252525",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
  },
  contentCompact: {
    paddingHorizontal: 16,
    paddingTop: 38,
  },
  installContent: {
    alignItems: "center",
  },
  benefitPills: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  benefitPillsCompact: {
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  benefitPill: {
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: "700",
    color: "#111111",
  },
  benefitPillPeach: {
    backgroundColor: "#FFB899",
  },
  benefitPillPink: {
    backgroundColor: "#FF9ECF",
  },
  benefitPillMint: {
    backgroundColor: "#8FF0C6",
  },
  installTitle: {
    maxWidth: "100%",
    marginBottom: 6,
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  installTitleCompact: {
    fontSize: 20,
    lineHeight: 24,
    marginBottom: 4,
  },
  installSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: "#A1A1AA",
    textAlign: "center",
    maxWidth: 330,
    marginBottom: 14,
  },
  tabContent: {
    alignItems: "center",
    width: "100%",
  },
  scanTitle: {
    width: "100%",
    marginBottom: 6,
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  instruction: {
    fontSize: 12.5,
    color: "#A1A1A1",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  qrWrapper: {
    padding: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    marginBottom: 16,
    boxShadow: "0px 8px 16px rgba(0, 0, 0, 0.2)",
  },
  qrWrapperCompact: {
    padding: 8,
    marginBottom: 10,
    borderRadius: 20,
  },
  installSteps: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 16,
  },
  installStepsCompact: {
    gap: 10,
    marginBottom: 12,
  },
  installStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: "center",
    textAlignVertical: "center",
    overflow: "hidden",
    fontSize: 11.5,
    lineHeight: 24,
    fontWeight: "800",
    color: "#111111",
  },
  stepNumberMint: {
    backgroundColor: "#8FF0C6",
  },
  stepNumberPink: {
    backgroundColor: "#FF9ECF",
  },
  stepNumberPeach: {
    backgroundColor: "#FFB899",
  },
  stepLabel: {
    color: "#D4D4D8",
    fontSize: 11.5,
    fontWeight: "500",
  },
  linkActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  sendLinkBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
  },
  sendLinkBtnText: {
    color: "#111111",
    fontSize: 12.5,
    fontWeight: "700",
  },
  copyLinkBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: "#171717",
    borderWidth: 1,
    borderColor: "#303030",
  },
  copyLinkBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  actionError: {
    marginTop: 10,
    color: "#FFB899",
    fontSize: 12,
    textAlign: "center",
  },
  scannerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
    paddingVertical: 8,
  },
  scannerLinkText: {
    color: "#8FF0C6",
    fontSize: 11.5,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  backToQr: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 18,
  },
  backToQrText: {
    color: "#FFB899",
    fontSize: 13,
    fontWeight: "700",
  },
  scannerBox: {
    width: "100%",
    height: 220,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#09090B",
    borderWidth: 1,
    borderColor: "#27272A",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  scannerPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  cameraIconHalo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#27272A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  cameraPlaceholderText: {
    color: "#A1A1AA",
    fontSize: 12.5,
    marginBottom: 16,
    textAlign: "center",
    maxWidth: 260,
    lineHeight: 18,
  },
  startCameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  startCameraBtnText: {
    color: "#09090B",
    fontSize: 13,
    fontWeight: "700",
  },
  stopCameraBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: "rgba(248, 113, 113, 0.12)",
    marginBottom: 12,
  },
  stopCameraBtnText: {
    color: "#F87171",
    fontSize: 12,
    fontWeight: "600",
  },
  scanSuccessBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(52, 211, 153, 0.14)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
    width: "100%",
  },
  scanSuccessText: {
    flex: 1,
    fontSize: 12,
    color: "#34D399",
    fontWeight: "600",
  },
  uploadRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 14,
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#27272A",
  },
  uploadBtnText: {
    fontSize: 12,
    color: "#D4D4D8",
  },
  viewfinderFrame: {
    position: "absolute",
    width: 150,
    height: 150,
    pointerEvents: "none",
  },
  corner: {
    position: "absolute",
    width: 22,
    height: 22,
    borderColor: "#34D399", // Neon Emerald Target
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 4,
  },
  laserLine: {
    position: "absolute",
    left: "15%",
    right: "15%",
    height: 2,
    backgroundColor: "#34D399",
    boxShadow: "0px 0px 8px rgba(52, 211, 153, 0.9)",
    pointerEvents: "none",
  },
  demoScanRow: {
    width: "100%",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  demoScanTitle: {
    fontSize: 12,
    color: "#71717A",
  },
  demoButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
  demoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#27272A",
    borderWidth: 1,
    borderColor: "#3F3F46",
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  targetRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: 14,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  targetChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#252528",
    borderWidth: 1,
    borderColor: "#323236",
  },
  targetChipActive: {
    backgroundColor: "#FFB899",
    borderColor: "#FFB899",
  },
  targetChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#D4D4D8",
  },
  targetChipTextActive: {
    color: "#111111",
    fontWeight: "800",
  },
  qrUrlPreview: {
    fontSize: 11.5,
    color: "#8FF0C6",
    backgroundColor: "#222226",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 14,
    maxWidth: "100%",
    overflow: "hidden",
  },
});
