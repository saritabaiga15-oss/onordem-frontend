import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AppFonts, Layout, Palette, SystemColors, TextStyles, alphaColor } from "@/constants/theme";
import { useT } from "@/i18n";
import {
  kindnessService,
  type KindnessSectionId,
  type KindnessVideo,
} from "@/services/kindnessService";
import { userProfileService } from "@/services/userProfileService";
import KindnessStoryViewerModal from "./KindnessStoryViewerModal";
import KindnessStoryUploadModal from "./KindnessStoryUploadModal";

interface KindnessVideoSectionsProps {
  /** Show compact horizontal Stories row (Home) or Kindness Hub with highlights/tags. */
  variant?: "home" | "hub";
  /** Optional filter when on Kindness Hub. */
  activeSectionFilter?: "all" | KindnessSectionId;
  onSeeAllPress?: () => void;
}

export default function KindnessVideoSections({
  variant = "home",
  activeSectionFilter = "all",
  onSeeAllPress,
}: KindnessVideoSectionsProps) {
  const t = useT();
  const [stories, setStories] = useState<KindnessVideo[]>(() => kindnessService.getVideos());
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [uploadVisible, setUploadVisible] = useState(false);
  const [onlyHighlights, setOnlyHighlights] = useState(false);
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);

  useEffect(() => {
    kindnessService.initialize();
    const sync = () => {
      setStories(kindnessService.getVideos());
    };
    sync();
    return kindnessService.subscribe(sync);
  }, []);

  const filteredStories = useMemo(() => {
    return stories.filter((item) => {
      if (activeSectionFilter !== "all" && item.section !== activeSectionFilter) return false;
      if (onlyHighlights && !item.isHighlighted) return false;
      if (activeHashtag && item.hashtag !== activeHashtag) return false;
      return true;
    });
  }, [stories, activeSectionFilter, onlyHighlights, activeHashtag]);

  const highlightedStories = useMemo(
    () => stories.filter((item) => item.isHighlighted),
    [stories]
  );

  const availableHashtags = useMemo(() => {
    const tags = new Set<string>();
    stories.forEach((s) => {
      if (s.hashtag) tags.add(s.hashtag);
    });
    return Array.from(tags);
  }, [stories]);

  const profile = userProfileService.getProfile();
  const uploadInitialSection: KindnessSectionId =
    activeSectionFilter === "out_of_kindness" ? "out_of_kindness" : "inspire";

  const openStoryAt = (index: number) => {
    setViewerIndex(index);
  };

  return (
    <View style={[styles.container, variant === "home" && styles.containerHome]}>
      {variant === "home" && onSeeAllPress && (
        <View style={styles.homeSeeAllRow}>
          <TouchableOpacity
            onPress={onSeeAllPress}
            style={styles.seeAllBtn}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t("common.seeAll")}
          >
            <Text style={[styles.seeAllText, { color: "#7DD3FC" }]}>{t("common.seeAll")}</Text>
            <Ionicons name="chevron-forward" size={14} color="#7DD3FC" />
          </TouchableOpacity>
        </View>
      )}
      {variant === "hub" && (
        <View style={styles.headerWrap}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerLeft}>
              <View style={styles.badgePill}>
                <Ionicons name="sparkles" size={12} color={Palette.accentMint} />
                <Text style={styles.badgeText}>Kindness Stories</Text>
              </View>
              <TouchableOpacity
                onPress={() => setUploadVisible(true)}
                style={styles.newStoryChip}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={t("kindness.shareVideo")}
              >
                <Ionicons name="add-circle-outline" size={13} color={Palette.accentCyan} />
                <Text style={styles.newStoryChipText}>{t("common.new")}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t("kindness.inspire.title")}
          </Text>
          <Text style={styles.sectionSub}>
            Tap a story circle to watch acts of kindness, or share your own moment.
          </Text>
        </View>
      )}

      {/* Hub Filters: Highlights & Kindness Hashtags */}
      {variant === "hub" && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hubFilterScroll}
        >
          <TouchableOpacity
            onPress={() => {
              setOnlyHighlights(false);
              setActiveHashtag(null);
            }}
            style={[
              styles.hubChip,
              !onlyHighlights && !activeHashtag && styles.hubChipActive,
            ]}
          >
            <Text
              style={[
                styles.hubChipText,
                !onlyHighlights && !activeHashtag && styles.hubChipTextActive,
              ]}
            >
              All Stories
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setOnlyHighlights((prev) => !prev)}
            style={[styles.hubChip, onlyHighlights && styles.hubChipActive]}
          >
            <Ionicons
              name={onlyHighlights ? "star" : "star-outline"}
              size={12}
              color={onlyHighlights ? "#111111" : Palette.accentAmber}
            />
            <Text style={[styles.hubChipText, onlyHighlights && styles.hubChipTextActive]}>
              Highlights ({highlightedStories.length})
            </Text>
          </TouchableOpacity>

          {availableHashtags.map((tag) => {
            const active = activeHashtag === tag;
            return (
              <TouchableOpacity
                key={tag}
                onPress={() => setActiveHashtag(active ? null : tag)}
                style={[styles.hubChip, active && styles.hubChipActive]}
              >
                <Text style={[styles.hubChipText, active && styles.hubChipTextActive]}>{tag}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Horizontal Instagram-Style Stories Row */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.storiesRow}
      >
        {/* "Your Story" Upload Option */}
        <TouchableOpacity
          onPress={() => setUploadVisible(true)}
          style={styles.storyItem}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Add your kindness story"
        >
          <View style={styles.yourStoryRing}>
            <View style={styles.avatarInnerGap}>
              {profile.avatarUri ? (
                <Image source={{ uri: profile.avatarUri }} style={styles.avatarImg} />
              ) : (
                <LinearGradient
                  colors={[
                    alphaColor(Palette.accentMint, 0.28),
                    alphaColor(Palette.accentCyan, 0.22),
                  ]}
                  style={[styles.avatarImg, styles.yourStoryPlaceholder]}
                >
                  <Ionicons name="heart-outline" size={24} color={Palette.accentMint} />
                </LinearGradient>
              )}
            </View>
            <View style={styles.addBadge}>
              <Ionicons name="add" size={14} color="#09090B" />
            </View>
          </View>
          <Text style={styles.storyName} numberOfLines={1}>
            Your Story
          </Text>
        </TouchableOpacity>

        {/* Community Kindness Stories */}
        {filteredStories.map((story, idx) => {
          const isUnseen = !story.isViewed;
          const avatarSource = story.creatorAvatar || story.thumbnailUri;

          return (
            <TouchableOpacity
              key={story.id}
              onPress={() => openStoryAt(idx)}
              style={styles.storyItem}
              activeOpacity={0.84}
              accessibilityRole="button"
              accessibilityLabel={`${story.creatorName}'s kindness story: ${story.title}`}
            >
              {isUnseen ? (
                <LinearGradient
                  colors={["#FF8FB1", "#FFD60A", "#63E6E2"]}
                  start={{ x: 0, y: 1 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.storyRingGradient}
                >
                  <View style={styles.avatarInnerGap}>
                    <Image source={{ uri: avatarSource }} style={styles.avatarImg} />
                  </View>
                  {story.isHighlighted && (
                    <View style={styles.highlightBadge}>
                      <Ionicons name="star" size={10} color="#111111" />
                    </View>
                  )}
                </LinearGradient>
              ) : (
                <View style={styles.storyRingViewed}>
                  <View style={styles.avatarInnerGap}>
                    <Image source={{ uri: avatarSource }} style={styles.avatarImg} />
                  </View>
                  {story.isHighlighted && (
                    <View style={styles.highlightBadge}>
                      <Ionicons name="star" size={10} color="#111111" />
                    </View>
                  )}
                </View>
              )}

              <Text
                style={[styles.storyName, !isUnseen && styles.storyNameViewed]}
                numberOfLines={1}
              >
                {story.creatorName}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {filteredStories.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="sparkles-outline" size={22} color={SystemColors.secondaryLabel} />
          <Text style={styles.emptyText}>
            No stories match this filter yet. Tap &ldquo;Your Story&rdquo; to share one!
          </Text>
        </View>
      )}

      {/* Full-Screen Story Viewer */}
      <KindnessStoryViewerModal
        visible={viewerIndex !== null}
        stories={filteredStories}
        initialIndex={viewerIndex ?? 0}
        onClose={() => setViewerIndex(null)}
      />

      {/* Upload Your Own Story Modal */}
      <KindnessStoryUploadModal
        visible={uploadVisible}
        initialSection={uploadInitialSection}
        onClose={() => setUploadVisible(false)}
        onPublished={(created) => {
          setUploadVisible(false);
          setOnlyHighlights(false);
          setActiveHashtag(null);
          const nextIdx = kindnessService
            .getVideos()
            .findIndex((item) => item.id === created.id);
          setViewerIndex(nextIdx >= 0 ? nextIdx : 0);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 14,
  },
  containerHome: {
    marginTop: 4,
    marginBottom: 16,
  },
  homeSeeAllRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: Layout.margin,
    marginBottom: 4,
  },
  headerWrap: {
    paddingHorizontal: Layout.margin,
    marginBottom: 12,
    gap: 4,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: alphaColor(Palette.accentMint, 0.14),
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.28),
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentMint,
  },
  newStoryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: alphaColor(Palette.accentCyan, 0.12),
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentCyan, 0.3),
  },
  newStoryChipText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentCyan,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: "600",
    color: Palette.accentCyan,
  },
  sectionTitle: {
    ...TextStyles.title3,
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  sectionSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
  },
  hubFilterScroll: {
    paddingHorizontal: Layout.margin,
    paddingBottom: 12,
    gap: 8,
  },
  hubChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  hubChipActive: {
    backgroundColor: Palette.accentMint,
    borderColor: Palette.accentMint,
  },
  hubChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },
  hubChipTextActive: {
    color: "#09090B",
    fontWeight: "700",
  },
  storiesRow: {
    paddingHorizontal: Layout.margin,
    paddingVertical: 4,
    gap: 14,
  },
  storyItem: {
    width: 78,
    alignItems: "center",
    gap: 6,
  },
  yourStoryRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    padding: 2.5,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alphaColor(Palette.accentMint, 0.7),
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  yourStoryPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  addBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Palette.accentMint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: SystemColors.systemBackground,
  },
  storyRingGradient: {
    width: 74,
    height: 74,
    borderRadius: 37,
    padding: 2.8,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  storyRingViewed: {
    width: 74,
    height: 74,
    borderRadius: 37,
    padding: 2.5,
    borderWidth: 1.8,
    borderColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  avatarInnerGap: {
    width: "100%",
    height: "100%",
    borderRadius: 35,
    padding: 2.5,
    backgroundColor: SystemColors.systemBackground,
    overflow: "hidden",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
    borderRadius: 32,
  },
  highlightBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.accentAmber,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: SystemColors.systemBackground,
  },
  storyName: {
    fontSize: 12,
    fontWeight: "600",
    color: SystemColors.label,
    textAlign: "center",
    width: "100%",
  },
  storyNameViewed: {
    color: SystemColors.secondaryLabel,
    fontWeight: "500",
  },
  emptyState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: Layout.margin,
    marginTop: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  emptyText: {
    flex: 1,
    fontSize: 13,
    color: SystemColors.secondaryLabel,
  },
});
