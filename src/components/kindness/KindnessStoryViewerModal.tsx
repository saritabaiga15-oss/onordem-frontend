import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useVideoPlayer, VideoView } from "expo-video";
import { AppFonts, Palette, SystemColors, alphaColor } from "@/constants/theme";
import { kindnessService, type KindnessVideo } from "@/services/kindnessService";
import { userProfileService } from "@/services/userProfileService";

const IMAGE_STORY_DURATION_MS = 6000;

interface KindnessStoryViewerModalProps {
  visible: boolean;
  stories: KindnessVideo[];
  initialIndex: number;
  onClose: () => void;
}

function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return "Recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

interface StoryVideoLayerProps {
  uri: string;
  paused: boolean;
  muted: boolean;
  onProgress: (fraction: number) => void;
  onLoadingChange: (loading: boolean) => void;
  onEnded: () => void;
}

function StoryVideoLayer({
  uri,
  paused,
  muted,
  onProgress,
  onLoadingChange,
  onEnded,
}: StoryVideoLayerProps) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.1;
  });

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (paused) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, paused]);

  useEffect(() => {
    onLoadingChange(true);
    const statusSub = player.addListener("statusChange", ({ status }) => {
      if (status === "readyToPlay") {
        onLoadingChange(false);
        if (!paused) player.play();
      } else if (status === "loading") {
        onLoadingChange(true);
      } else if (status === "error") {
        onLoadingChange(false);
      }
    });

    const timeSub = player.addListener("timeUpdate", ({ currentTime }) => {
      const dur = player.duration;
      if (dur > 0) {
        onProgress(Math.min(1, Math.max(0, currentTime / dur)));
      }
    });

    const endSub = player.addListener("playToEnd", () => {
      onProgress(1);
      onEnded();
    });

    return () => {
      statusSub.remove();
      timeSub.remove();
      endSub.remove();
    };
  }, [player, onEnded, onLoadingChange, onProgress]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

export default function KindnessStoryViewerModal({
  visible,
  stories,
  initialIndex,
  onClose,
}: KindnessStoryViewerModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isDesktopFrame = width >= 768;

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [replyText, setReplyText] = useState("");
  const [isReplying, setIsReplying] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const heartScale = useRef(new Animated.Value(1)).current;

  const currentStory = stories[currentIndex] ?? null;

  useEffect(() => {
    if (visible) {
      const clamped = Math.max(0, Math.min(initialIndex, Math.max(0, stories.length - 1)));
      setCurrentIndex(clamped);
      setProgress(0);
      setIsPaused(false);
      setIsReplying(false);
      setReplyText("");
    }
  }, [visible, initialIndex, stories.length]);

  useEffect(() => {
    if (!visible || !currentStory) return;
    kindnessService.markViewed(currentStory.id);
    kindnessService.incrementView(currentStory.id);
    setProgress(0);
    setIsLoading(true);
  }, [visible, currentStory?.id]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const goToNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((i) => i + 1);
      setProgress(0);
    } else {
      onClose();
    }
  }, [currentIndex, stories.length, onClose]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [currentIndex]);

  // Auto-advance timer for image stories
  const isImageStory = currentStory?.mediaType === "image";
  useEffect(() => {
    if (!visible || !currentStory || !isImageStory) return;
    if (isPaused || isReplying || isLoading) return;

    const tickMs = 50;
    const step = tickMs / IMAGE_STORY_DURATION_MS;
    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + step;
        if (next >= 1) {
          clearInterval(interval);
          setTimeout(goToNext, 0);
          return 1;
        }
        return next;
      });
    }, tickMs);

    return () => clearInterval(interval);
  }, [visible, currentStory?.id, isImageStory, isPaused, isReplying, isLoading, goToNext]);

  const handleToggleLike = () => {
    if (!currentStory) return;
    kindnessService.toggleLike(currentStory.id);
    Animated.sequence([
      Animated.timing(heartScale, { toValue: 1.35, duration: 110, useNativeDriver: true }),
      Animated.timing(heartScale, { toValue: 1, duration: 130, useNativeDriver: true }),
    ]).start();
  };

  const handleSendReply = (overrideText?: string) => {
    if (!currentStory) return;
    const text = (overrideText ?? replyText).trim();
    if (!text) return;
    const profile = userProfileService.getProfile();
    kindnessService.addReply(currentStory.id, profile.name || "You", text);
    if (!overrideText) setReplyText("");
    setIsReplying(false);
    showToast(`Reply sent to ${currentStory.creatorName}`);
  };

  const handleShare = async () => {
    if (!currentStory) return;
    const shareMsg = `"${currentStory.title}" — ${currentStory.creatorName} on Honodem Act of Kindness`;
    try {
      if (Platform.OS === "web") {
        const nav = typeof navigator !== "undefined" ? navigator : undefined;
        if (nav?.share) {
          await nav.share({ title: currentStory.title, text: shareMsg });
          return;
        }
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(shareMsg);
          showToast("Story link copied to clipboard");
          return;
        }
      } else {
        await Share.share({ message: shareMsg });
      }
    } catch {
      // User cancelled share
    }
  };

  if (!visible || !currentStory) return null;

  const frameWidth = isDesktopFrame ? Math.min(430, width - 96) : width;
  const frameHeight = isDesktopFrame ? Math.min(820, height - 48) : height;
  const effectivePaused = isPaused || isReplying;
  const latestReplies = currentStory.replies?.slice(-2) ?? [];

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        {/* Desktop left navigation chevron */}
        {isDesktopFrame && currentIndex > 0 && (
          <TouchableOpacity
            onPress={goToPrev}
            style={[styles.desktopNavBtn, styles.desktopNavLeft]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Previous story"
          >
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        <View
          style={[
            styles.storyFrame,
            {
              width: frameWidth,
              height: frameHeight,
              borderRadius: isDesktopFrame ? 24 : 0,
            },
          ]}
        >
          {/* Media Layer */}
          <View style={styles.mediaLayer}>
            {isImageStory ? (
              <Image
                key={currentStory.id}
                source={{ uri: currentStory.videoUri || currentStory.thumbnailUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onLoadStart={() => setIsLoading(true)}
                onLoad={() => setIsLoading(false)}
                onError={() => setIsLoading(false)}
              />
            ) : (
              <StoryVideoLayer
                key={currentStory.id}
                uri={currentStory.videoUri}
                paused={effectivePaused}
                muted={isMuted}
                onProgress={setProgress}
                onLoadingChange={setIsLoading}
                onEnded={goToNext}
              />
            )}

            {/* Top & Bottom subtle readability gradients */}
            <LinearGradient
              colors={["rgba(0,0,0,0.72)", "rgba(0,0,0,0.18)", "transparent"]}
              locations={[0, 0.2, 0.38]}
              style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}
            />
            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.35)", "rgba(0,0,0,0.88)"]}
              locations={[0.45, 0.72, 1]}
              style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}
            />

            {/* Loading Indicator */}
            {isLoading && (
              <View style={styles.loadingCenter} pointerEvents="none">
                <ActivityIndicator size="large" color={Palette.accentMint} />
              </View>
            )}

            {/* Tap Left / Right Zones (with hold-to-pause) */}
            <View style={styles.tapZonesRow}>
              <Pressable
                style={styles.tapLeftZone}
                onPress={goToPrev}
                onLongPress={() => setIsPaused(true)}
                onPressOut={() => setIsPaused(false)}
                delayLongPress={180}
                accessibilityRole="button"
                accessibilityLabel="Previous story"
              />
              <Pressable
                style={styles.tapRightZone}
                onPress={goToNext}
                onLongPress={() => setIsPaused(true)}
                onPressOut={() => setIsPaused(false)}
                delayLongPress={180}
                accessibilityRole="button"
                accessibilityLabel="Next story"
              />
            </View>
          </View>

          {/* Top Chrome: Progress Bars + Creator Header */}
          <View
            style={[
              styles.topChrome,
              { paddingTop: isDesktopFrame ? 16 : Math.max(insets.top + 8, 16) },
            ]}
          >
            {/* Segmented Progress Bars */}
            <View style={styles.progressRow}>
              {stories.map((s, idx) => {
                const fillPercent =
                  idx < currentIndex ? 100 : idx === currentIndex ? Math.round(progress * 100) : 0;
                return (
                  <View key={s.id} style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${fillPercent}%` }]} />
                  </View>
                );
              })}
            </View>

            {/* Creator Info & Action Icons */}
            <View style={styles.headerRow}>
              <View style={styles.creatorLeft}>
                <Image
                  source={{ uri: currentStory.creatorAvatar || currentStory.thumbnailUri }}
                  style={styles.creatorAvatar}
                />
                <View style={{ flex: 1 }}>
                  <View style={styles.creatorNameRow}>
                    <Text style={styles.creatorName} numberOfLines={1}>
                      {currentStory.creatorName}
                    </Text>
                    <Text style={styles.timeText}>{formatRelativeTime(currentStory.createdAt)}</Text>
                  </View>
                  <View style={styles.subMetaRow}>
                    {currentStory.hashtag ? (
                      <Text style={styles.hashtagPill}>{currentStory.hashtag}</Text>
                    ) : null}
                    <Text style={styles.locationText} numberOfLines={1}>
                      {currentStory.location}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.headerControls}>
                {!isImageStory && (
                  <TouchableOpacity
                    onPress={() => setIsMuted((m) => !m)}
                    style={styles.iconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={isMuted ? "Unmute video" : "Mute video"}
                  >
                    <Ionicons
                      name={isMuted ? "volume-mute" : "volume-high"}
                      size={18}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => setIsPaused((p) => !p)}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={isPaused ? "Play story" : "Pause story"}
                >
                  <Ionicons name={isPaused ? "play" : "pause"} size={17} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    kindnessService.toggleHighlight(currentStory.id);
                    showToast(
                      currentStory.isHighlighted
                        ? "Removed from Highlights"
                        : "Saved to Story Highlights"
                    );
                  }}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Highlight story"
                >
                  <Ionicons
                    name={currentStory.isHighlighted ? "star" : "star-outline"}
                    size={18}
                    color={currentStory.isHighlighted ? Palette.accentAmber : "#FFFFFF"}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onClose}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close story viewer"
                >
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Toast Feedback */}
          {toastMessage && (
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          )}

          {/* Bottom Chrome: Caption, Creator Views, Replies & Interactive Bar */}
          <View
            style={[
              styles.bottomChrome,
              { paddingBottom: isDesktopFrame ? 18 : Math.max(insets.bottom + 12, 18) },
            ]}
          >
            {currentStory.mentorName ? (
              <View style={styles.honourBadge}>
                <Ionicons name="sparkles" size={12} color={Palette.accentMint} />
                <Text style={styles.honourBadgeText}>Honouring {currentStory.mentorName}</Text>
              </View>
            ) : null}

            <Text style={styles.storyTitle} numberOfLines={2}>
              {currentStory.title}
            </Text>
            <Text style={styles.storyCaption} numberOfLines={3}>
              {currentStory.story}
            </Text>

            {/* Creator View Count + Replies */}
            <View style={styles.statsRow}>
              <View style={styles.viewCountPill}>
                <Ionicons name="eye-outline" size={14} color="rgba(255,255,255,0.85)" />
                <Text style={styles.viewCountText}>
                  {currentStory.views.toLocaleString()} views
                </Text>
              </View>
              {currentStory.isUserSubmitted && (
                <View style={styles.creatorTagPill}>
                  <Text style={styles.creatorTagText}>Your Story</Text>
                </View>
              )}
              {latestReplies.length > 0 && (
                <View style={styles.replyPreviewPill}>
                  <Ionicons name="chatbubble-outline" size={12} color={Palette.accentCyan} />
                  <Text style={styles.replyPreviewText} numberOfLines={1}>
                    {latestReplies[latestReplies.length - 1].senderName}:{" "}
                    {latestReplies[latestReplies.length - 1].text}
                  </Text>
                </View>
              )}
            </View>

            {/* Quick Emoji Reactions */}
            {isReplying && (
              <View style={styles.emojiBar}>
                {["❤️", "🙏", "✨", "👏", "🥹"].map((emoji) => (
                  <TouchableOpacity
                    key={emoji}
                    onPress={() => handleSendReply(emoji)}
                    style={styles.emojiBtn}
                  >
                    <Text style={styles.emojiText}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Reply + Like + Share Row */}
            <View style={styles.actionBar}>
              <View style={styles.replyInputWrap}>
                <TextInput
                  value={replyText}
                  onChangeText={setReplyText}
                  onFocus={() => setIsReplying(true)}
                  onBlur={() => {
                    if (!replyText.trim()) setIsReplying(false);
                  }}
                  onSubmitEditing={() => handleSendReply()}
                  placeholder={`Reply to ${currentStory.creatorName}...`}
                  placeholderTextColor="rgba(255,255,255,0.65)"
                  style={styles.replyInput}
                  returnKeyType="send"
                />
                {replyText.trim().length > 0 && (
                  <TouchableOpacity
                    onPress={() => handleSendReply()}
                    style={styles.sendReplyBtn}
                  >
                    <Ionicons name="send" size={15} color="#111111" />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                onPress={handleToggleLike}
                style={styles.bottomIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Like story"
              >
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                  <Ionicons
                    name={currentStory.isLiked ? "heart" : "heart-outline"}
                    size={24}
                    color={currentStory.isLiked ? Palette.accentPink : "#FFFFFF"}
                  />
                </Animated.View>
                <Text style={styles.bottomCountText}>{currentStory.likes}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleShare}
                style={styles.bottomIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Share story"
              >
                <Ionicons name="paper-plane-outline" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Desktop right navigation chevron */}
        {isDesktopFrame && currentIndex < stories.length - 1 && (
          <TouchableOpacity
            onPress={goToNext}
            style={[styles.desktopNavBtn, styles.desktopNavRight]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Next story"
          >
            <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#050507",
    alignItems: "center",
    justifyContent: "center",
  },
  storyFrame: {
    backgroundColor: "#000000",
    overflow: "hidden",
    position: "relative",
    borderWidth: Platform.OS === "web" ? 1 : 0,
    borderColor: "rgba(255,255,255,0.12)",
  },
  mediaLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#0B0B0F",
  },
  loadingCenter: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  tapZonesRow: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
  },
  tapLeftZone: {
    width: "34%",
    height: "100%",
  },
  tapRightZone: {
    width: "66%",
    height: "100%",
  },
  topChrome: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    gap: 12,
  },
  progressRow: {
    flexDirection: "row",
    gap: 5,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.28)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  creatorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  creatorAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.7)",
  },
  creatorNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  creatorName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    maxWidth: 150,
  },
  timeText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.72)",
    fontWeight: "500",
  },
  subMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  hashtagPill: {
    fontSize: 11,
    fontWeight: "700",
    color: Palette.accentMint,
  },
  locationText: {
    fontSize: 11,
    color: "rgba(255,255,255,0.72)",
  },
  headerControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.42)",
    alignItems: "center",
    justifyContent: "center",
  },
  toastPill: {
    position: "absolute",
    top: 108,
    alignSelf: "center",
    backgroundColor: "rgba(20,20,26,0.92)",
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.45),
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  toastText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  bottomChrome: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    gap: 8,
  },
  honourBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: alphaColor(Palette.accentMint, 0.18),
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.38),
  },
  honourBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentMint,
  },
  storyTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    lineHeight: 22,
  },
  storyCaption: {
    fontSize: 13.5,
    color: "rgba(255,255,255,0.88)",
    lineHeight: 19,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  viewCountPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  viewCountText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  creatorTagPill: {
    backgroundColor: alphaColor(Palette.accentPink, 0.22),
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  creatorTagText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFD1DC",
  },
  replyPreviewPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "60%",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  replyPreviewText: {
    fontSize: 11.5,
    color: "rgba(255,255,255,0.9)",
  },
  emojiBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 6,
    backgroundColor: "rgba(20,20,26,0.78)",
    borderRadius: 999,
  },
  emojiBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  emojiText: {
    fontSize: 22,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  replyInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 44,
  },
  replyInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13.5,
    paddingVertical: 0,
  },
  sendReplyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.accentMint,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },
  bottomIconBtn: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 36,
  },
  bottomCountText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 1,
  },
  desktopNavBtn: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  desktopNavLeft: {
    left: 20,
  },
  desktopNavRight: {
    right: 20,
  },
});
