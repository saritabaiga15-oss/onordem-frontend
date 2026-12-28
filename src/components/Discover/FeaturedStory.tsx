import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Story } from "@/types/story";
import { useResponsive } from "@/hooks/useResponsive";

interface FeaturedStoryProps {
  story: Story;
  onReadStory: (story: Story) => void;
  onToggleBookmark: (storyId: string) => void;
}

export default function FeaturedStory({
  story,
  onReadStory,
  onToggleBookmark,
}: FeaturedStoryProps) {
  const { isMobile } = useResponsive();
  const useSplitLayout = !isMobile;

  return (
    <View style={styles.container}>
      <View style={[styles.card, useSplitLayout && styles.cardSplit]}>
        {/* Hero Image (full-height left panel on tablet/desktop so subject is never cropped) */}
        <View style={[styles.imageWrapper, useSplitLayout && styles.imageWrapperSplit]}>
          <Image
            source={{ uri: story.imageUrl }}
            style={styles.image}
            resizeMode="cover"
          />
          <View style={styles.imageTint} />

          <View style={styles.imageTopRow}>
            <View style={styles.relationshipTag}>
              <Text style={styles.relationshipText}>{story.relationship}</Text>
            </View>

            <TouchableOpacity
              onPress={() => onToggleBookmark(story.id)}
              activeOpacity={0.8}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.bookmarkBtn}
              accessibilityRole="button"
              accessibilityLabel={
                story.isBookmarked
                  ? "Remove bookmark from featured story"
                  : "Bookmark featured story"
              }
            >
              <Ionicons
                name={story.isBookmarked ? "bookmark" : "bookmark-outline"}
                size={16}
                color={story.isBookmarked ? "#7DD3FC" : "#FFFFFF"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Dark Editorial Card Body */}
        <View style={[styles.cardBody, useSplitLayout && styles.cardBodySplit]}>
          <Text style={styles.sectionLabel}>FEATURED STORY</Text>
          <Text style={styles.storyTitle} numberOfLines={2}>
            {story.title}
          </Text>
          <Text style={styles.storyExcerpt} numberOfLines={3}>
            “{story.excerpt}”
          </Text>

          <View style={styles.cardFooter}>
            <Text style={styles.authorMeta} numberOfLines={2}>
              {story.author} • {story.readTime}
            </Text>

            <TouchableOpacity
              onPress={() => onReadStory(story)}
              activeOpacity={0.85}
              style={styles.readBtn}
              accessibilityRole="button"
              accessibilityLabel={`Read story: ${story.title}`}
            >
              <Text style={styles.readBtnText}>Read Their Story</Text>
              <Ionicons name="arrow-forward" size={14} color="#111111" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  card: {
    borderRadius: 24,
    backgroundColor: "#0E0E11",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
  },
  cardSplit: {
    flexDirection: "row",
    minHeight: 280,
  },
  imageWrapper: {
    height: 150,
    width: "100%",
    position: "relative",
    backgroundColor: "#2C2224",
  },
  imageWrapperSplit: {
    width: "46%",
    height: undefined,
    minHeight: 280,
  },
  image: {
    ...StyleSheet.absoluteFill,
    width: "100%",
    height: "100%",
  },
  imageTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(38, 24, 26, 0.35)",
  },
  imageTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
    zIndex: 2,
  },
  relationshipTag: {
    backgroundColor: "#FCE883",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  relationshipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111111",
  },
  bookmarkBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0, 0, 0, 0.38)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  cardBody: {
    padding: 18,
    backgroundColor: "#0E0E11",
  },
  cardBodySplit: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#67D2FF",
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  storyTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    color: "#FFFFFF",
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  storyExcerpt: {
    fontSize: 13,
    color: "rgba(235, 235, 245, 0.72)",
    lineHeight: 19,
    fontStyle: "italic",
    marginBottom: 18,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  authorMeta: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: "rgba(235, 235, 245, 0.65)",
    fontWeight: "500",
  },
  readBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  readBtnText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#111111",
  },
});
