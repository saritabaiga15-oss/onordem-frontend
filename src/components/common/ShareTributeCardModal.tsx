import React, { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AppFonts, Palette, alphaColor } from "@/constants/theme";

export interface ShareableTributeData {
  quote: string;
  author: string;
  role?: string;
  badge?: string;
}

interface ShareTributeCardModalProps {
  visible: boolean;
  data: ShareableTributeData | null;
  onClose: () => void;
  onOpenQr?: () => void;
}

/**
 * Turns any Honodem quote, lesson, or mentor dedication into a story-sized
 * keepsake card ready to share, copy, or download as a PNG on web.
 */
export default function ShareTributeCardModal({
  visible,
  data,
  onClose,
  onOpenQr,
}: ShareTributeCardModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!visible || !data) return null;

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const shareText = `“${data.quote}”\n— ${data.author}${data.role ? `, ${data.role}` : ""}\n\nShared via Honodem`;

  const handleShare = async () => {
    try {
      if (Platform.OS === "web") {
        const nav = typeof navigator !== "undefined" ? navigator : undefined;
        if (nav?.share) {
          await nav.share({ title: `Honodem · ${data.author}`, text: shareText });
          return;
        }
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(shareText);
          showFeedback("Copied to clipboard");
          return;
        }
      } else {
        await Share.share({ message: shareText });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleDownloadWebPng = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      void handleShare();
      return;
    }

    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        void handleShare();
        return;
      }

      // Rich dark mint-obsidian gradient backdrop
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, "#102421");
      bg.addColorStop(0.55, "#0B0D12");
      bg.addColorStop(1, "#07080A");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);

      // Subtle border frame
      ctx.strokeStyle = "rgba(99, 230, 226, 0.24)";
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 56, 968, 1238);

      // Badge label
      ctx.fillStyle = "#63E6E2";
      ctx.font = "700 28px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText((data.badge || "HONOUR YOUR MENTOR").toUpperCase(), 110, 175);

      // Opening quote mark
      ctx.fillStyle = "rgba(232, 185, 49, 0.85)";
      ctx.font = "800 130px Georgia, serif";
      ctx.fillText("“", 100, 340);

      // Wrapped quote text
      ctx.fillStyle = "#F6F2EB";
      ctx.font = "600 54px Georgia, serif";
      const words = data.quote.split(" ");
      let line = "";
      let y = 430;
      const maxWidth = 860;
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth) {
          ctx.fillText(line, 110, y);
          line = word;
          y += 76;
          if (y > 900) break;
        } else {
          line = testLine;
        }
      }
      if (line && y <= 960) ctx.fillText(line, 110, y);

      // Attribution divider + author
      ctx.fillStyle = "#63E6E2";
      ctx.fillRect(110, Math.min(y + 88, 1010), 96, 5);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 36px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(`— ${data.author}`, 110, Math.min(y + 150, 1072));

      if (data.role) {
        ctx.fillStyle = "rgba(235, 235, 245, 0.68)";
        ctx.font = "500 28px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.fillText(data.role, 110, Math.min(y + 196, 1118));
      }

      // Golden Honodem Wordmark Footer
      ctx.fillStyle = "#E8B931";
      ctx.font = "italic 600 58px Georgia, serif";
      ctx.fillText("Honodem", 110, 1228);

      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `honodem-${data.author.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "tribute"}.png`;
      link.href = url;
      link.click();
      showFeedback("Keepsake card downloaded");
    } catch {
      void handleShare();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.modalBox}>
          <View style={styles.topBar}>
            <Text style={styles.modalTitle}>Shareable Keepsake Card</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Story-sized Tribute Preview Card */}
          <LinearGradient
            colors={["#102421", "#0C0F14", "#08090C"]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.cardPreview}
          >
            <View style={styles.cardGlowOrb} />
            <Text style={styles.cardBadge}>
              {(data.badge || "HONOUR YOUR MENTOR").toUpperCase()}
            </Text>
            <Text style={styles.cardQuoteMark}>“</Text>
            <Text style={styles.cardQuoteText} numberOfLines={6}>
              {data.quote}
            </Text>
            <View style={styles.cardFooter}>
              <View style={styles.cardDivider} />
              <Text style={styles.cardAuthor}>— {data.author}</Text>
              {data.role ? <Text style={styles.cardRole}>{data.role}</Text> : null}
              <Text style={styles.cardWordmark}>Honodem</Text>
            </View>
          </LinearGradient>

          {feedback ? (
            <View style={styles.feedbackPill}>
              <Ionicons name="checkmark-circle" size={14} color={Palette.accentMint} />
              <Text style={styles.feedbackText}>{feedback}</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <TouchableOpacity onPress={handleDownloadWebPng} style={styles.primaryBtn}>
              <Ionicons
                name={Platform.OS === "web" ? "download-outline" : "share-outline"}
                size={18}
                color="#09090B"
              />
              <Text style={styles.primaryBtnText}>
                {Platform.OS === "web" ? "Save Card PNG" : "Share Card"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleShare} style={styles.secondaryBtn}>
              <Ionicons name="copy-outline" size={17} color="#FFFFFF" />
              <Text style={styles.secondaryBtnText}>Share Text</Text>
            </TouchableOpacity>

            {onOpenQr ? (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onOpenQr();
                }}
                style={styles.iconBtn}
                accessibilityLabel="Show living tribute QR"
              >
                <Ionicons name="qr-code-outline" size={18} color={Palette.accentMint} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalBox: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#141519",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 14,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardPreview: {
    borderRadius: 20,
    padding: 24,
    minHeight: 330,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.25),
  },
  cardGlowOrb: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: alphaColor(Palette.accentMint, 0.08),
  },
  cardBadge: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: Palette.accentMint,
  },
  cardQuoteMark: {
    fontSize: 48,
    lineHeight: 40,
    fontWeight: "800",
    color: "#E8B931",
    marginTop: 8,
  },
  cardQuoteText: {
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "600",
    color: "#F6F2EB",
    fontFamily: AppFonts.displaySerif,
    marginVertical: 8,
  },
  cardFooter: {
    marginTop: 12,
    gap: 3,
  },
  cardDivider: {
    width: 36,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: Palette.accentMint,
    marginBottom: 8,
  },
  cardAuthor: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  cardRole: {
    fontSize: 12,
    color: "rgba(235,235,245,0.68)",
  },
  cardWordmark: {
    fontFamily: AppFonts.handwritten,
    fontSize: 28,
    lineHeight: 32,
    color: "#E8B931",
    marginTop: 10,
  },
  feedbackPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: alphaColor(Palette.accentMint, 0.12),
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Palette.accentMint,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#09090B",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: alphaColor(Palette.accentMint, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
});
