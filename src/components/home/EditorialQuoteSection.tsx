import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppFonts, Layout, Palette, SystemColors } from "@/constants/theme";

export interface EditorialQuoteItem {
  id: string;
  quote: string;
  author: string;
  role: string;
}

interface EditorialQuoteSectionProps {
  quotes?: EditorialQuoteItem[];
  onPressCard?: (item: EditorialQuoteItem) => void;
}

const DEFAULT_QUOTES: [EditorialQuoteItem, EditorialQuoteItem] = [
  {
    id: "eq-1",
    quote: "Every meaningful life begins with someone who believed in your story.",
    author: "Mr. Daniel",
    role: "Professor of Philosophy",
  },
  {
    id: "eq-2",
    quote:
      "Your mentor may leave the room, but the quiet lessons they planted in you never stop growing.",
    author: "Mrs. Anita Sharma",
    role: "High School Science Mentor",
  },
];

export default function EditorialQuoteSection({
  quotes,
  onPressCard,
}: EditorialQuoteSectionProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const primary = quotes?.[0] ?? DEFAULT_QUOTES[0];
  const secondary = quotes?.[1] ?? DEFAULT_QUOTES[1];
  const cardWidth = isWide ? undefined : Math.min(286, Math.max(248, width * 0.72));

  const cards = (
    <>
      {/* Left Card: Deep Ink Editorial Poster */}
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => onPressCard?.(primary)}
        style={[
          styles.darkPosterCard,
          isWide ? styles.wideCardFlex : { width: cardWidth },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Lesson from ${primary.author}`}
      >
        <View style={styles.darkPosterAccentStrip} />
        <Text style={styles.darkQuoteMark}>“</Text>
        <Text style={styles.darkQuoteText} numberOfLines={5}>
          {primary.quote}
        </Text>
        <View style={styles.darkAttribution}>
          <View style={styles.attributionRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.darkAuthor}>— {primary.author}</Text>
              <Text style={styles.darkRole}>{primary.role}</Text>
            </View>
            <View style={styles.shareHintDark}>
              <Ionicons name="share-outline" size={14} color="#E4D8C5" />
            </View>
          </View>
        </View>
        <Text pointerEvents="none" style={styles.darkWatermarkLetter}>
          H
        </Text>
      </TouchableOpacity>

      {/* Right Card: Layered Warm Parchment Card */}
      <View
        style={[
          styles.parchmentWrapper,
          isWide ? styles.wideCardFlex : { width: cardWidth },
        ]}
      >
        <View style={styles.parchmentBackLayer} />
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => onPressCard?.(secondary)}
          style={styles.parchmentCard}
          accessibilityRole="button"
          accessibilityLabel={`Quote from ${secondary.author}`}
        >
          <Text style={styles.parchmentQuoteMark}>”</Text>
          <Text style={styles.parchmentQuoteText} numberOfLines={6}>
            {secondary.quote}
          </Text>
          <View style={styles.parchmentAttribution}>
            <View style={styles.attributionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.parchmentAuthor}>— {secondary.author}</Text>
                <Text style={styles.parchmentRole}>{secondary.role}</Text>
              </View>
              <View style={styles.shareHintLight}>
                <Ionicons name="share-outline" size={14} color="#1B6B68" />
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionEyebrow}>LESSONS &amp; QUOTES</Text>
          <Text style={styles.sectionTitle}>Words That Shaped Us</Text>
        </View>
      </View>

      {isWide ? (
        <View style={styles.wideRow}>{cards}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.mobileScroll}
        >
          {cards}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 26,
  },
  headerRow: {
    paddingHorizontal: Layout.margin,
    marginBottom: 12,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: Palette.accentMint,
    marginBottom: 3,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  wideRow: {
    flexDirection: "row",
    gap: 16,
    paddingHorizontal: Layout.margin,
  },
  wideCardFlex: {
    flex: 1,
  },
  mobileScroll: {
    paddingHorizontal: Layout.margin,
    gap: 14,
  },
  // Left Dark Editorial Poster
  darkPosterCard: {
    backgroundColor: "#111114",
    borderRadius: 22,
    padding: 20,
    paddingRight: 26,
    minHeight: 264,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  darkPosterAccentStrip: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: 10,
    backgroundColor: "#C8D3C5",
  },
  darkQuoteMark: {
    fontSize: 48,
    lineHeight: 44,
    fontWeight: "800",
    color: "#F3ECE1",
    marginBottom: 4,
  },
  darkQuoteText: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "700",
    color: "#F6F1E9",
    fontFamily: AppFonts.displaySerif,
    letterSpacing: -0.3,
  },
  darkAttribution: {
    marginTop: 18,
    gap: 2,
    zIndex: 2,
  },
  darkAuthor: {
    fontSize: 13,
    fontWeight: "700",
    color: "#E4D8C5",
  },
  darkRole: {
    fontSize: 11.5,
    color: "rgba(228, 216, 197, 0.68)",
  },
  darkWatermarkLetter: {
    position: "absolute",
    bottom: -36,
    left: 12,
    fontSize: 136,
    fontWeight: "900",
    color: "rgba(99, 230, 226, 0.08)",
    zIndex: 0,
  },
  // Right Layered Parchment Card
  parchmentWrapper: {
    position: "relative",
    minHeight: 264,
    paddingTop: 10,
    paddingHorizontal: 6,
  },
  parchmentBackLayer: {
    position: "absolute",
    top: 18,
    left: 0,
    right: 0,
    bottom: 8,
    borderRadius: 22,
    backgroundColor: "#9E7356",
    opacity: 0.85,
  },
  parchmentCard: {
    flex: 1,
    backgroundColor: "#D6C6B2",
    borderRadius: 22,
    padding: 20,
    paddingTop: 26,
    justifyContent: "space-between",
    position: "relative",
  },
  parchmentQuoteMark: {
    position: "absolute",
    top: -12,
    left: 18,
    fontSize: 52,
    lineHeight: 52,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  parchmentQuoteText: {
    fontSize: 16.5,
    lineHeight: 23,
    fontWeight: "500",
    color: "#221E1A",
    fontFamily: AppFonts.displaySerif,
  },
  parchmentAttribution: {
    marginTop: 16,
    gap: 2,
  },
  parchmentAuthor: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1B6B68",
  },
  parchmentRole: {
    fontSize: 11.5,
    color: "#3A5F5D",
    fontWeight: "500",
  },
  attributionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  shareHintDark: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  shareHintLight: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(27,107,104,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
});
