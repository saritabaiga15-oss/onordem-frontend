import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
  Platform,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";

// Design System Tokens
import { alphaColor, AppFonts, Layout, Palette, SystemColors, TextStyles } from "@/constants/theme";

// Modular Reusable Components
import SectionHeader from "../components/home/SectionHeader";
import MentorCard, { MentorData } from "../components/home/MentorCard";
import type { MemoryData } from "../components/home/MemoryCard";
import MemoryCollage from "../components/home/MemoryCollage";
import FollowingFeed from "../components/home/FollowingFeed";
import { useT, type StringKey } from "@/i18n";
import VoiceNoteCard, { VoiceNoteData } from "../components/home/VoiceNoteCard";
import QuickAction from "../components/home/QuickAction";
import BottomNavigation, { NavTab } from "../components/home/BottomNavigation";
import AddMemoryModal from "../components/home/AddMemoryModal";
import VoiceRecorderModal, {
  RecordedVoiceNote,
} from "../components/home/VoiceRecorderModal";
import { memoryService } from "@/services/memoryService";
import { followService } from "@/services/followService";
import { userProfileService } from "@/services/userProfileService";
import type { UserProfile } from "@/services/userProfileService";
import { getAuthToken } from "@/services/api";
import type { WallItem, WallMemory } from "@/types/memoryWall";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { useCanUseQrScanner } from "@/hooks/useQrScannerAvailability";
import { useResponsive } from "@/hooks/useResponsive";
import { useQrModal } from "@/context/QrModalContext";
import { themeService } from "@/services/themeService";
import KindnessVideoSections from "@/components/kindness/KindnessVideoSections";
import OnThisDayBanner from "@/components/home/OnThisDayBanner";
import ShareTributeCardModal, {
  type ShareableTributeData,
} from "@/components/common/ShareTributeCardModal";
import EditorialQuoteSection, {
  type EditorialQuoteItem,
} from "@/components/home/EditorialQuoteSection";

// Mentors & Feed Data (Populated dynamically from user data & backend)
const MENTORS_DATA: MentorData[] = [];
const MEMORIES_DATA: MemoryData[] = [];
const VOICE_NOTES: VoiceNoteData[] = [];

const MEMORY_WALL_FILTERS = [
  { id: "all", label: "All Memories", icon: "sparkles-outline", color: Palette.accentSky },
  { id: "photo", label: "Photos", icon: "camera-outline", color: Palette.accentLavender },
  { id: "gratitude", label: "Gratitude", icon: "chatbubble-ellipses-outline", color: Palette.accentPink },
  { id: "voice", label: "Audio", icon: "mic-outline", color: Palette.accentPeach },
  { id: "achievement", label: "Milestones", icon: "trophy-outline", color: Palette.accentMint },
  { id: "lesson", label: "Lessons", icon: "book-outline", color: Palette.accentAmber },
] as const;

interface MemoryFilterPillProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  isActive: boolean;
  onPress: () => void;
}

function MemoryFilterPill({
  label,
  icon,
  color,
  isActive,
  onPress,
}: MemoryFilterPillProps) {
  const scale = React.useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1.04 : 1,
      speed: 24,
      bounciness: 5,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [isActive, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.75}
        style={[styles.filterPill, isActive && styles.filterPillActive]}
        accessibilityRole="button"
        accessibilityLabel={`${label} filter`}
        accessibilityState={{ selected: isActive }}
      >
        <Ionicons
          name={icon}
          size={14}
          color={isActive ? SystemColors.inverseLabel : color}
        />
        <Text
          style={[
            styles.filterText,
            { color: isActive ? SystemColors.inverseLabel : color },
            isActive && styles.filterTextActive,
          ]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function getGreetingKey(): StringKey {
  const hour = new Date().getHours();
  if (hour < 12) return "home.greeting.morning";
  if (hour < 17) return "home.greeting.afternoon";
  return "home.greeting.evening";
}

function formatAudioDuration(seconds: number) {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

// Mentors & Feed Data (Populated dynamically from user memories & database)

function toWallItem(memory: MemoryData): WallItem {
  const mentor = memoryService
    .getAllMentorProfiles()
    .find((profile) => profile.name.toLowerCase() === memory.mentorName.toLowerCase());
  const parsedDate = Date.parse(memory.date);
  const createdAt = Number.isNaN(parsedDate)
    ? new Date().toISOString()
    : new Date(parsedDate).toISOString();
  const base = {
    id: `home-${memory.id}`,
    mentorName: memory.mentorName,
    mentorId: mentor?.id,
    relationship: mentor?.relationship || "Mentor",
    createdAt,
    isPinned: false,
  };

  if (memory.type === "achievement") {
    return {
      ...base,
      kind: "milestone",
      title: memory.title,
      description: memory.content,
      year: memory.date.match(/\d{4}/)?.[0] || new Date().getFullYear().toString(),
      type: "breakthrough",
      accentColor: Palette.oceanTeal,
    };
  }
  if (memory.type === "lesson") {
    return {
      ...base,
      kind: "lesson",
      lessonTitle: memory.title,
      quote: memory.content,
      story: memory.content,
      category: "Reflection",
    };
  }
  if (memory.type === "tribute") {
    return {
      ...base,
      kind: "tribute",
      title: memory.title,
      photoUri: memory.image || "",
      quote: memory.content,
      story: memory.content,
      templateId: "editorial",
    };
  }

  return {
    ...base,
    kind: "memory",
    title: memory.title,
    excerpt: memory.content,
    story: memory.content,
    imageUri: memory.image,
    year: memory.date.match(/\d{4}/)?.[0] || new Date().getFullYear().toString(),
    emotion: memory.type === "gratitude" ? "Gratitude" : "Remembered",
    emotionColor: Palette.turquoise,
    quote: memory.type === "gratitude" ? memory.content : undefined,
  };
}

export default function HomeScreen() {
  const t = useT();
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [mentorsList, setMentorsList] = useState<MentorData[]>(MENTORS_DATA);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isVoiceRecorderOpen, setIsVoiceRecorderOpen] = useState(false);
  const [wallItems, setWallItems] = useState<WallItem[]>(() =>
    memoryService.getAllMemories()
  );
  const [profile, setProfile] = useState<UserProfile>(() => userProfileService.getProfile());
  const [homeSearch, setHomeSearch] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isMobile, isTablet, isDesktop, isLargeDesktop, showRightPanel, navMode } = useResponsive();
  const isBrowser = useIsBrowser();
  const canUseQrScanner = useCanUseQrScanner();
  const { openQrModal } = useQrModal();
  const [reflectionInput, setReflectionInput] = useState("");
  const [hasSubmittedReflection, setHasSubmittedReflection] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [shareCardData, setShareCardData] = useState<ShareableTributeData | null>(null);
  const [scheme, setScheme] = useState(() => themeService.getScheme());

  useEffect(() => {
    return themeService.subscribe(() => {
      setScheme(themeService.getScheme());
    });
  }, []);

  const isLight = scheme === "light";

  // Auth guard: If user has no active token, redirect to /login
  React.useEffect(() => {
    getAuthToken()
      .then((token) => {
        if (!token) {
          router.replace("/login");
        }
      })
      .catch(() => {
        router.replace("/login");
      });
  }, []);

  React.useEffect(
    () => userProfileService.subscribe((nextProfile) => setProfile(nextProfile)),
    []
  );

  React.useEffect(
    () =>
      memoryService.subscribe(() => {
        setWallItems(memoryService.getAllMemories());
        const realMentors = memoryService.getAllMentorProfiles().map((m) => ({
          id: m.id,
          name: m.name,
          role: m.relationship || "Mentor",
          avatar: m.avatarUri || "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&auto=format&fit=crop&q=80",
          quote: m.meaningfulQuote || m.description || "",
          memoriesCount: m.itemCount || 0,
          yearsKnown: m.duration || "Honoured",
          isBookmarked: false,
          trait: m.trait || "Guide",
          traitIcon: (m.traitIcon || "heart-outline") as any,
          lessonCarried: m.meaningfulQuote || "",
          coverColor: m.coverColor || Palette.accentSky,
        }));
        setMentorsList(realMentors);
      }),
    []
  );

  const recordedVoiceNotes = useMemo<VoiceNoteData[]>(
    () =>
      wallItems
        .filter(
          (item): item is WallMemory & { audioUri: string } =>
            item.kind === "memory" && typeof item.audioUri === "string"
        )
        .map((item) => ({
          id: item.id,
          title: item.title,
          mentorName: item.mentorName,
          duration: formatAudioDuration(item.audioDuration ?? 0),
          date: new Date(item.createdAt).toLocaleDateString("en-US", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          category: "Voice Memory",
          audioUri: item.audioUri,
          durationSeconds: item.audioDuration,
        })),
    [wallItems]
  );

  const voiceNotes = useMemo(
    () => [...recordedVoiceNotes, ...VOICE_NOTES],
    [recordedVoiceNotes]
  );

  // Smooth entrance fade
  const fadeAnim = useMemo(() => new Animated.Value(0), []);

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 650,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [fadeAnim]);

  const handleBookmarkToggle = (id: string) => {
    setMentorsList((prev) =>
      prev.map((mentor) =>
        mentor.id === id
          ? { ...mentor, isBookmarked: !mentor.isBookmarked }
          : mentor
      )
    );
  };

  const handleOpenMentor = (mentor: MentorData) => {
    const profile =
      memoryService
        .getAllMentorProfiles()
        .find((item) => item.name.toLowerCase() === mentor.name.toLowerCase()) ??
      memoryService.addMentor({
        name: mentor.name,
        relationship: mentor.role,
      });
    router.push({
      pathname: "/mentor-profile/[id]",
      params: { id: profile.id },
    });
  };

  const handleOpenHomeMemory = (memory: MemoryData) => {
    const fallbackItem = toWallItem(memory);
    const itemId = memoryService.getMemoryById(fallbackItem.id)
      ? fallbackItem.id
      : memoryService.addMemory(fallbackItem);
    router.push({
      pathname: "/memory-detail/[id]",
      params: { id: itemId },
    });
  };

  const handleCreateFromModal = (option: string) => {
    if (option === "tribute") {
      router.push("/create-tribute");
      return;
    }
    if (option === "media") {
      router.push("/upload-memory");
      return;
    }
    if (option === "memory" || option === "letter" || option === "lesson") {
      router.push({ pathname: "/create", params: { type: option } });
    }
  };

  const handleSaveVoiceRecording = (recording: RecordedVoiceNote) => {
    const now = new Date();
    const itemId = memoryService.addMemory({
      kind: "memory",
      id: `voice-${Date.now()}`,
      mentorName: recording.mentorName,
      relationship: "Mentor",
      title: recording.title,
      excerpt: `Voice memory recorded on ${now.toLocaleDateString()}.`,
      story: `A voice memory recorded on ${now.toLocaleDateString()}.`,
      audioUri: recording.uri,
      audioDuration: recording.durationSeconds,
      year: String(now.getFullYear()),
      emotion: "Gratitude",
      emotionColor: Palette.oceanTeal,
      createdAt: now.toISOString(),
      isPinned: false,
    });
    setIsVoiceRecorderOpen(false);
    router.push({ pathname: "/memory-detail/[id]", params: { id: itemId } });
  };

  const handleSaveReflection = () => {
    const text = reflectionInput.trim();
    if (!text) {
      Alert.alert("Reflection required", "Write a few words before saving your reflection.");
      return;
    }
    memoryService.addMemory({
      kind: "lesson",
      id: `reflection-${Date.now()}`,
      mentorName: "My Mentor",
      relationship: "Mentor",
      lessonTitle: "Today's Reflection",
      quote: text,
      story: text,
      category: "Daily Reflection",
      createdAt: new Date().toISOString(),
      isPinned: false,
    });
    setHasSubmittedReflection(true);
  };

  const filteredMemories = useMemo(() => {
    if (selectedTag === "all") return MEMORIES_DATA;
    return MEMORIES_DATA.filter((m) => m.type === selectedTag);
  }, [selectedTag]);

  const filteredMentors = useMemo(() => {
    const query = homeSearch.trim().toLowerCase();
    if (!query) return mentorsList;
    return mentorsList.filter((mentor) =>
      [mentor.name, mentor.role, mentor.quote]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [homeSearch, mentorsList]);

  const featuredMentor = mentorsList[0];

  // Recent Memories (3-4 photo-based cards from wallItems)
  const recentMemoryItems = useMemo(() => {
    return wallItems.slice(0, 4).map((item) => {
      const mAny = item as any;
      const photo =
        mAny.photoUri ||
        mAny.imageUri ||
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80";
      const title =
        mAny.title ||
        mAny.lessonTitle ||
        (mAny.quote ? String(mAny.quote).slice(0, 56) : `Memory with ${item.mentorName}`);
      const dateStr = new Date(item.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
      return { id: item.id, title, mentorName: item.mentorName, photo, dateStr, kind: item.kind };
    });
  }, [wallItems]);

  // Memory of the Day (rotates automatically by day of year)
  const [memoryOfTheDayIndex, setMemoryOfTheDayIndex] = useState(0);

  useEffect(() => {
    setMemoryOfTheDayIndex(Math.floor(Date.now() / 86400000));
  }, []);

  const memoryOfTheDay = useMemo(() => {
    if (wallItems.length > 0) {
      const picked = wallItems[memoryOfTheDayIndex % wallItems.length] as any;
      return {
        id: picked.id as string,
        title: (picked.title || picked.lessonTitle || `A moment with ${picked.mentorName}`) as string,
        mentorName: picked.mentorName as string,
        story: (picked.story || picked.quote || "Some moments stay with us forever.") as string,
        photo: (picked.photoUri ||
          picked.imageUri ||
          "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&auto=format&fit=crop&q=80") as string,
        isFallback: false,
      };
    }
    if (mentorsList.length > 0) {
      const mentor = mentorsList[memoryOfTheDayIndex % mentorsList.length];
      return {
        id: mentor.id,
        title: mentor.name,
        mentorName: mentor.role,
        story: mentor.quote || "A guiding light along your journey.",
        photo: mentor.avatar,
        isFallback: false,
      };
    }
    return {
      id: "motd-fallback",
      title: "The First Encouragement",
      mentorName: "Your Favourite Mentor",
      story:
        "Think back to the first person who noticed your potential before you saw it yourself.",
      photo:
        "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&auto=format&fit=crop&q=80",
      isFallback: true,
    };
  }, [wallItems, mentorsList]);

  // Editorial Lesson & Quote items (from saved lessons/tributes or curated defaults)
  const editorialQuotes = useMemo<EditorialQuoteItem[] | undefined>(() => {
    const fromWall = wallItems
      .filter((w: any) => Boolean(w.quote))
      .slice(0, 2)
      .map((w: any) => ({
        id: w.id,
        quote: String(w.quote),
        author: w.mentorName,
        role: w.relationship || "Mentor",
      }));
    return fromWall.length === 2 ? fromWall : undefined;
  }, [memoryOfTheDayIndex, wallItems]);

  // Celebrate Someone (upcoming milestones / mentor appreciations)
  const celebrationCards = useMemo(() => {
    if (mentorsList.length > 0) {
      return mentorsList.slice(0, 3).map((m, idx) => ({
        id: `cel-${m.id}`,
        name: m.name,
        occasion:
          idx === 0
            ? "Gratitude Milestone"
            : idx === 1
              ? "Mentor Appreciation"
              : "Memory Anniversary",
        detail: `Send a heartfelt tribute or note to ${m.name}`,
        avatar: m.avatar,
      }));
    }
    return [
      {
        id: "cel-1",
        name: "Birthday or Milestone",
        occasion: "Upcoming Celebration",
        detail: "Record a short thank-you tribute before their special day.",
        avatar:
          "https://images.unsplash.com/photo-1513151233558-d860c5398176?w=400&auto=format&fit=crop&q=80",
      },
      {
        id: "cel-2",
        name: "Mentor Anniversary",
        occasion: "Years of Guidance",
        detail: "Honour the day a teacher, coach, or parent changed your path.",
        avatar:
          "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&auto=format&fit=crop&q=80",
      },
    ];
  }, [mentorsList]);

  const showInlineHeaderLogo = navMode === "bottom";

  const celebrateSectionContent = (
    <View style={[styles.sectionBlock, showRightPanel && styles.rightPanelSection]}>
      <View style={[styles.mentorSectionHeader, showRightPanel && styles.rightPanelHeader]}>
        <View>
          <Text style={styles.eyebrowMint}>CELEBRATE SOMEONE</Text>
          <Text style={showRightPanel ? styles.rightPanelTitle : styles.mentorSectionTitle}>
            Birthdays &amp; Milestones
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.celebrateList,
          showRightPanel && styles.rightPanelList,
          isTablet && !showRightPanel && styles.celebrateTabletGrid,
        ]}
      >
        {celebrationCards.map((cel) => (
          <TouchableOpacity
            key={cel.id}
            activeOpacity={0.86}
            onPress={() => router.push("/create-tribute")}
            style={[
              styles.celebrateCard,
              isTablet && !showRightPanel && styles.celebrateCardTablet,
              showRightPanel && styles.celebrateCardCompact,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Celebrate ${cel.name}`}
          >
            <Image source={{ uri: cel.avatar }} style={styles.celebrateAvatar} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.celebrateOccasion}>{cel.occasion}</Text>
              <Text style={styles.celebrateName} numberOfLines={1}>
                {cel.name}
              </Text>
              <Text style={styles.celebrateDetail} numberOfLines={2}>
                {cel.detail}
              </Text>
            </View>
            <View style={styles.celebrateCta}>
              <Text style={styles.celebrateCtaText}>Celebrate</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const qrPromptCard = canUseQrScanner ? (
    <View
      style={[
        styles.webQrPrompt,
        showRightPanel && styles.webQrPromptRightPanel,
        windowWidth < 480 && styles.webQrPromptNarrow,
      ]}
    >
      <View
        style={[
          styles.webQrPromptIcon,
          windowWidth < 480 && styles.webQrPromptIconNarrow,
        ]}
      >
        <Ionicons name="qr-code-outline" size={24} color={SystemColors.label} />
      </View>
      <View style={styles.webQrPromptCopy}>
        <Text style={styles.webQrPromptTitle}>{t("home.phoneCard.title")}</Text>
        <Text style={styles.webQrPromptSubtitle}>{t("home.phoneCard.subtitle")}</Text>
      </View>
      <View style={[styles.webQrBtnRow, showRightPanel && styles.webQrBtnRowRightPanel]}>
        <TouchableOpacity
          style={[
            styles.webQrPromptButton,
            windowWidth < 480 && styles.webQrPromptButtonNarrow,
          ]}
          onPress={() => openQrModal("https://honodem.com", "show")}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={t("home.phoneCard.cta")}
        >
          <Text style={styles.webQrPromptButtonText}>{t("home.phoneCard.cta")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.webQrScanButton}
          onPress={() => openQrModal("https://honodem.com", "scan")}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={t("home.phoneCard.scanCta")}
        >
          <Ionicons name="scan-outline" size={16} color={SystemColors.label} />
          <Text style={styles.webQrScanButtonText}>{t("home.phoneCard.scanCta")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Pure Cloud Canvas */}
      <View style={styles.paperCanvas} />

      <KeyboardAvoidingView style={styles.mainContainer} behavior="padding">
        <Animated.View style={[styles.mainContainer, { opacity: fadeAnim }]}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              (isTablet || isDesktop) && styles.scrollContentWide,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.responsivePageFrame,
                showRightPanel && styles.responsivePageFrameSplit,
                isLargeDesktop && styles.responsivePageFrameLarge,
              ]}
            >
              <View style={[styles.mainColumn, showRightPanel && styles.mainColumnSplit]}>
                <View style={styles.welcomeRow}>
                  {showInlineHeaderLogo ? (
                    <View style={styles.brandRow} accessibilityLabel="Honodem">
                      <Text style={styles.brandWordmark} numberOfLines={1}>
                        Honodem
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.desktopGreetingWrap}>
                      <Text style={styles.desktopGreetingTitle} accessibilityRole="header">
                        {t(getGreetingKey())}
                        {profile.name && profile.name !== "User"
                          ? ` ${profile.name.split(" ")[0]}`
                          : ""}
                      </Text>
                      <Text style={styles.desktopGreetingSub}>{t("home.tagline")}</Text>
                    </View>
                  )}
                  <View style={styles.headerActions}>
                    <TouchableOpacity
                      style={styles.notificationButton}
                      activeOpacity={0.75}
                      onPress={() =>
                        Alert.alert(
                          "Notifications",
                          "You’re all caught up on your memories."
                        )
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Notifications"
                    >
                      <Ionicons
                        name="notifications-outline"
                        size={24}
                        color={SystemColors.blue}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.profileAvatarBtn}
                      activeOpacity={0.8}
                      onPress={() => router.push("/profile")}
                      accessibilityRole="button"
                      accessibilityLabel="Open your profile"
                    >
                      {profile.avatarUri ? (
                        <Image
                          source={{ uri: profile.avatarUri }}
                          style={styles.profileAvatar}
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons
                          name="person-outline"
                          size={20}
                          color={SystemColors.secondaryLabel}
                        />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

            {/* 2. Act of Kindness Stories at the very top (Instagram-style Circles) */}
            <KindnessVideoSections variant="home" />

            {featuredMentor ? (
              <View style={styles.featuredStory}>
                <Image
                  source={{ uri: featuredMentor.avatar }}
                  style={styles.featuredStoryImage}
                  resizeMode="cover"
                  accessibilityLabel={`Portrait of ${featuredMentor.name}`}
                />
                <LinearGradient
                  colors={["transparent", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.96)"]}
                  locations={[0, 0.38, 1]}
                  style={styles.featuredStoryOverlay}
                />
                <View style={styles.featuredStoryContent}>
                  <View style={styles.featuredStoryBadge}>
                    <Text style={styles.featuredStoryBadgeText}>Featured Mentor</Text>
                  </View>
                  <Text style={styles.featuredStoryQuote} numberOfLines={3}>
                    &ldquo;{featuredMentor.quote}&rdquo;
                  </Text>
                  <Text style={styles.featuredStoryMentor} numberOfLines={1}>
                    {featuredMentor.name} · {featuredMentor.role}
                  </Text>
                  <TouchableOpacity
                    style={styles.watchStoryButton}
                    activeOpacity={0.85}
                    onPress={() => handleOpenMentor(featuredMentor)}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${featuredMentor.name}'s profile`}
                  >
                    <Text style={styles.watchStoryText}>View Profile</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.emptyMentorCard,
                  {
                    borderColor: isLight
                      ? "rgba(20, 120, 110, 0.22)"
                      : "rgba(255, 255, 255, 0.1)",
                    boxShadow: isLight
                      ? "0px 10px 28px rgba(0, 0, 0, 0.08)"
                      : "0px 18px 42px rgba(0, 0, 0, 0.75)",
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isLight
                      ? ["#F4FAF9", "#EDF4F3", "#E9EFF2"]
                      : ["#11221F", "#0D1016", "#090B0E"]
                  }
                  start={{ x: 0.1, y: 0 }}
                  end={{ x: 0.9, y: 1 }}
                  style={styles.emptyMentorGradient}
                >
                  {/* Subtle Top-Right Glass Orb */}
                  <View
                    pointerEvents="none"
                    style={[
                      styles.emptyMentorOrb,
                      {
                        backgroundColor: isLight
                          ? "rgba(99, 230, 226, 0.12)"
                          : "rgba(255, 255, 255, 0.035)",
                        borderColor: isLight
                          ? "rgba(99, 230, 226, 0.25)"
                          : "rgba(255, 255, 255, 0.08)",
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.emptyMentorBadge,
                      {
                        backgroundColor: isLight
                          ? "rgba(12, 129, 123, 0.1)"
                          : "rgba(255, 255, 255, 0.06)",
                        borderColor: isLight
                          ? "rgba(12, 129, 123, 0.24)"
                          : "rgba(255, 255, 255, 0.14)",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.emptyMentorBadgeDot,
                        {
                          backgroundColor: isLight ? "#0C817B" : Palette.accentMint,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.featuredStoryBadgeText,
                        styles.emptyMentorBadgeText,
                        { color: isLight ? "#0C817B" : "rgba(255, 255, 255, 0.92)" },
                      ]}
                    >
                      Honour Your Mentor
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.featuredStoryQuote,
                      styles.emptyMentorQuote,
                      { color: isLight ? "#1C1C1E" : "#FFFFFF" },
                    ]}
                  >
                    A mentor empowers you to see a possible future, and believe it can be obtained.
                  </Text>

                  <LinearGradient
                    colors={
                      isLight
                        ? ["#0C817B", "#007AFF"]
                        : [Palette.accentMint, Palette.accentCyan]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.emptyMentorDivider}
                  />

                  <Text
                    style={[
                      styles.featuredStoryMentor,
                      styles.emptyMentorSubtitle,
                      {
                        color: isLight
                          ? "rgba(60, 60, 67, 0.78)"
                          : "rgba(235, 235, 245, 0.68)",
                      },
                    ]}
                  >
                    Start honouring the teachers, coaches, and leaders who shaped you.
                  </Text>

                  <TouchableOpacity
                    style={styles.emptyMentorCtaWrap}
                    activeOpacity={0.86}
                    onPress={() => router.push("/create-mentor")}
                    accessibilityRole="button"
                    accessibilityLabel="Add your first mentor"
                  >
                    <View
                      style={[
                        styles.emptyMentorCtaGradient,
                        { backgroundColor: isLight ? "#111113" : "#FFFFFF" },
                      ]}
                    >
                      <Text
                        style={[
                          styles.watchStoryText,
                          styles.emptyMentorCtaText,
                          { color: isLight ? "#FFFFFF" : "#09090B" },
                        ]}
                      >
                        Add Your First Mentor
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={17}
                        color={isLight ? "#FFFFFF" : "#09090B"}
                      />
                    </View>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            )}

            {/* 3B. People Behind My Journey */}
            <View style={styles.sectionBlock}>
              <View style={styles.mentorSectionHeader}>
                <View>
                  <Text style={styles.eyebrowMint}>PEOPLE BEHIND MY JOURNEY</Text>
                  <Text style={styles.mentorSectionTitle}>Those Who Shaped You</Text>
                </View>
              </View>

              {mentorsList.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.journeyScroll}
                >
                  {mentorsList.map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      activeOpacity={0.85}
                      onPress={() => handleOpenMentor(m)}
                      style={styles.journeyChipCard}
                    >
                      <Image source={{ uri: m.avatar }} style={styles.journeyAvatar} />
                      <Text style={styles.journeyName} numberOfLines={1}>
                        {m.name}
                      </Text>
                      <Text style={styles.journeyRole} numberOfLines={1}>
                        {m.role}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.journeyScroll}
                >
                  {[
                    { title: "Teachers", sub: "School & College", icon: "school-outline" as const, color: Palette.accentMint },
                    { title: "Coaches", sub: "Sports & Craft", icon: "trophy-outline" as const, color: Palette.accentCyan },
                    { title: "Family", sub: "Parents & Elders", icon: "heart-outline" as const, color: Palette.accentPink },
                  ].map((slot) => (
                    <TouchableOpacity
                      key={slot.title}
                      activeOpacity={0.85}
                      onPress={() => router.push("/create-mentor")}
                      style={styles.journeySlotCard}
                    >
                      <View style={[styles.journeySlotIcon, { backgroundColor: alphaColor(slot.color, 0.14) }]}>
                        <Ionicons name={slot.icon} size={20} color={slot.color} />
                      </View>
                      <Text style={styles.journeyName}>{slot.title}</Text>
                      <Text style={styles.journeyRole}>{slot.sub}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* 4. Recent Memories (3-4 Photo-Based Cards) */}
            <View style={styles.sectionBlock}>
              <View style={styles.mentorSectionHeader}>
                <View>
                  <Text style={styles.eyebrowMint}>RECENT MEMORIES</Text>
                  <Text style={styles.mentorSectionTitle} accessibilityRole="header">
                    Moments Worth Keeping
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.push("/memory-wall")}
                  style={styles.homeSeeAllLink}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="See all memories"
                >
                  <Text style={styles.homeSeeAllText}>See All</Text>
                  <Ionicons name="chevron-forward" size={14} color="#7DD3FC" />
                </TouchableOpacity>
              </View>

              {recentMemoryItems.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.recentMemoriesScroll}
                >
                  {recentMemoryItems.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.86}
                      onPress={() =>
                        router.push({ pathname: "/memory-detail/[id]", params: { id: item.id } })
                      }
                      style={styles.recentMemoryCard}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                    >
                      <Image
                        source={{ uri: item.photo }}
                        style={styles.recentMemoryImg}
                        resizeMode="cover"
                      />
                      <LinearGradient
                        colors={["transparent", "rgba(0,0,0,0.86)"]}
                        locations={[0.35, 1]}
                        style={StyleSheet.absoluteFill}
                      />
                      <View style={styles.recentMemoryDatePill}>
                        <Text style={styles.recentMemoryDateText}>{item.dateStr}</Text>
                      </View>
                      <View style={styles.recentMemoryContent}>
                        <Text style={styles.recentMemoryTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text style={styles.recentMemoryMentor} numberOfLines={1}>
                          {item.mentorName}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setIsAddModalOpen(true)}
                  style={styles.emptyMemoriesCard}
                >
                  <View style={styles.emptyMemoriesIcon}>
                    <Ionicons name="images-outline" size={22} color={Palette.accentMint} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.emptyMemoriesTitle}>Capture Your First Memory</Text>
                    <Text style={styles.emptyMemoriesSub}>
                      Add a photo, story, or voice note about someone who shaped your life.
                    </Text>
                  </View>
                  <Ionicons name="add-circle" size={26} color={Palette.accentMint} />
                </TouchableOpacity>
              )}
            </View>

            {/* 6. Memory of the Day */}
            <View style={styles.sectionBlock}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  if (memoryOfTheDay.isFallback) {
                    setIsAddModalOpen(true);
                  } else {
                    router.push({
                      pathname: "/memory-detail/[id]",
                      params: { id: memoryOfTheDay.id },
                    });
                  }
                }}
                style={styles.motdCard}
                accessibilityRole="button"
                accessibilityLabel={`Memory of the Day: ${memoryOfTheDay.title}`}
              >
                <Image
                  source={{ uri: memoryOfTheDay.photo }}
                  style={styles.motdImage}
                  resizeMode="cover"
                />
                <LinearGradient
                  colors={["rgba(0,0,0,0.18)", "rgba(0,0,0,0.55)", "rgba(0,0,0,0.92)"]}
                  locations={[0, 0.45, 1]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.motdBadge}>
                  <Ionicons name="sparkles" size={12} color="#09090B" />
                  <Text style={styles.motdBadgeText}>MEMORY OF THE DAY</Text>
                </View>
                <View style={styles.motdContent}>
                  <Text style={styles.motdMentor}>{memoryOfTheDay.mentorName}</Text>
                  <Text style={styles.motdTitle} numberOfLines={2}>
                    {memoryOfTheDay.title}
                  </Text>
                  <Text style={styles.motdStory} numberOfLines={2}>
                    {memoryOfTheDay.story}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* 7A. Editorial Lesson & Quote Showcase */}
            <EditorialQuoteSection
              quotes={editorialQuotes}
              onPressCard={(item) =>
                setShareCardData({
                  quote: item.quote,
                  author: item.author,
                  role: item.role,
                  badge: "Lesson I Carry",
                })
              }
            />

            {/* "On This Day" quiet flashback (renders only when saved memories exist) */}
            <OnThisDayBanner
              items={wallItems}
              onPressMemory={(id) =>
                router.push({ pathname: "/memory-detail/[id]", params: { id } })
              }
            />

            {/* 7B. Today's Reflection (Daily Gratitude Challenge) */}
            <View style={styles.reflectionSection}>
              <View style={styles.reflectionCard}>
                <View style={styles.reflectionHeader}>
                  <View style={styles.reflectionBadge}>
                    <Ionicons name="bulb-outline" size={14} color={Palette.accentAmber} />
                    <Text style={styles.reflectionTag}>TODAY&apos;S REFLECTION</Text>
                  </View>
                </View>
                <Text style={styles.reflectionQuestion}>
                  &ldquo;What is one quiet lesson from your mentor that you still carry today?&rdquo;
                </Text>
                {hasSubmittedReflection ? (
                  <View style={styles.reflectionSuccess}>
                    <Ionicons name="checkmark-circle" size={18} color={Palette.accentMint} />
                    <Text style={styles.reflectionSuccessText}>
                      Saved to your personal memory archive.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.reflectionInputRow}>
                    <TextInput
                      value={reflectionInput}
                      onChangeText={setReflectionInput}
                      placeholder="Write a short gratitude note..."
                      placeholderTextColor={SystemColors.placeholderText}
                      style={styles.reflectionInput}
                      returnKeyType="done"
                      onSubmitEditing={handleSaveReflection}
                    />
                    <TouchableOpacity
                      onPress={handleSaveReflection}
                      style={styles.reflectionSubmitBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Save reflection"
                    >
                      <Ionicons name="arrow-up" size={18} color="#09090B" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* 8. Celebrate Someone (shown in main column on mobile/tablet/small laptop) */}
            {!showRightPanel && celebrateSectionContent}

            {/* 8B. Voices That Stay */}
            <View style={styles.sectionBlock}>
              <View style={styles.mentorSectionHeader}>
                <View>
                  <Text style={styles.eyebrowMint}>VOICES THAT STAY</Text>
                  <Text style={styles.mentorSectionTitle}>Audio Keepsakes</Text>
                </View>
              </View>

              {voiceNotes.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.voiceScroll}
                >
                  {voiceNotes.map((vn) => (
                    <VoiceNoteCard key={vn.id} voiceNote={vn} />
                  ))}
                </ScrollView>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={() => setIsVoiceRecorderOpen(true)}
                  style={styles.voicePromptCard}
                  accessibilityRole="button"
                  accessibilityLabel="Record a voice keepsake"
                >
                  <View style={styles.voicePromptIcon}>
                    <Ionicons name="mic" size={20} color={Palette.accentMint} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.voicePromptTitle}>Record a Voice Thank-You</Text>
                    <Text style={styles.voicePromptSub}>
                      Preserve spoken gratitude in your own voice for someone who mattered.
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Palette.accentMint} />
                </TouchableOpacity>
              )}
            </View>

            {/* Desktop/Laptop Browser only: QR & Scanner prompt (shown inline when right panel is hidden) */}
            {!showRightPanel && qrPromptCard}
              </View>

              {/* Right Companion Panel on Wide Desktop (>= 1280px) */}
              {showRightPanel && (
                <View style={styles.rightCompanionPanel}>
                  {/* Quick Actions Card */}
                  <View style={styles.rightQuickCard}>
                    <Text style={styles.eyebrowMint}>QUICK ACTIONS</Text>
                    <Text style={styles.rightPanelTitle}>Create &amp; Honour</Text>
                    <View style={styles.rightQuickGrid}>
                      {[
                        {
                          label: "Add Memory",
                          icon: "add-circle-outline" as const,
                          color: Palette.accentMint,
                          onPress: () => setIsAddModalOpen(true),
                        },
                        {
                          label: "Create Tribute",
                          icon: "heart-outline" as const,
                          color: Palette.accentCoral,
                          onPress: () => router.push("/create-tribute"),
                        },
                        {
                          label: "Record Voice",
                          icon: "mic-outline" as const,
                          color: Palette.accentAmber,
                          onPress: () => setIsVoiceRecorderOpen(true),
                        },
                        {
                          label: "Add Mentor",
                          icon: "person-add-outline" as const,
                          color: Palette.accentSky,
                          onPress: () => router.push("/create-mentor"),
                        },
                      ].map((action) => (
                        <TouchableOpacity
                          key={action.label}
                          activeOpacity={0.82}
                          onPress={action.onPress}
                          style={styles.rightQuickTile}
                          accessibilityRole="button"
                          accessibilityLabel={action.label}
                        >
                          <View
                            style={[
                              styles.rightQuickIcon,
                              { backgroundColor: alphaColor(action.color, 0.14) },
                            ]}
                          >
                            <Ionicons name={action.icon} size={18} color={action.color} />
                          </View>
                          <Text style={styles.rightQuickLabel} numberOfLines={1}>
                            {action.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {celebrateSectionContent}
                  {qrPromptCard}
                </View>
              )}
            </View>

            {/* Extra Bottom Padding for floating nav on mobile only */}
            <View
              style={{
                height: isMobile ? Math.max(insets.bottom + 72, 110) : Math.max(insets.bottom + 24, 36),
              }}
            />
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>

      {/* Floating Bottom Navigation Bar */}
      <BottomNavigation
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        onCreatePress={() => setIsAddModalOpen(true)}
      />

      {/* Add Memory Modal Action Sheet */}
      <AddMemoryModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSelectOption={(optionKey) => {
          handleCreateFromModal(optionKey);
        }}
      />
      <VoiceRecorderModal
        visible={isVoiceRecorderOpen}
        onClose={() => setIsVoiceRecorderOpen(false)}
        onSave={handleSaveVoiceRecording}
      />

      {/* Shareable Tribute / Keepsake Card Modal */}
      <ShareTributeCardModal
        visible={shareCardData !== null}
        data={shareCardData}
        onClose={() => setShareCardData(null)}
        onOpenQr={() => openQrModal("https://honodem.com", "show")}
      />

      {/* "More" Actions Sheet */}
      <Modal
        visible={isMoreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsMoreOpen(false)}
      >
        <View style={styles.moreOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setIsMoreOpen(false)} />
          <View style={[styles.moreSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.moreHandle} />
            <Text style={styles.moreTitle}>More Actions</Text>
            {(
              [
                {
                  icon: "person-add-outline",
                  label: t("home.action.addMentor"),
                  sub: "Add someone who shaped your journey",
                  color: Palette.accentSky,
                  route: "/create-mentor",
                },
                {
                  icon: "sparkles-outline",
                  label: "Act of Kindness Stories",
                  sub: "Watch & share kindness stories",
                  color: Palette.accentMint,
                  route: "/kindness",
                },
                {
                  icon: "medkit-outline",
                  label: t("home.action.careFund"),
                  sub: "Support unwell teachers & mentors",
                  color: Palette.accentCoral,
                  route: "/donate",
                },
                {
                  icon: "compass-outline",
                  label: "Discover Community",
                  sub: "Explore tributes & stories",
                  color: Palette.accentCyan,
                  route: "/discover",
                },
                {
                  icon: "bookmark-outline",
                  label: "Saved Memories",
                  sub: "Revisit your bookmarked keepsakes",
                  color: Palette.accentAmber,
                  route: "/saved-items",
                },
              ] as const
            ).map((item) => (
              <TouchableOpacity
                key={item.route}
                onPress={() => {
                  setIsMoreOpen(false);
                  router.push(item.route as never);
                }}
                style={styles.moreRow}
                activeOpacity={0.8}
              >
                <View style={[styles.moreIcon, { backgroundColor: alphaColor(item.color, 0.16) }]}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moreRowLabel}>{item.label}</Text>
                  <Text style={styles.moreRowSub}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={SystemColors.secondaryLabel} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: SystemColors.systemBackground,
  },
  paperCanvas: {
    ...StyleSheet.absoluteFill,
    backgroundColor: SystemColors.systemBackground,
  },
  mainContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
  },

  welcomeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Layout.margin,
    marginBottom: 16,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  brandWordmark: {
    fontFamily: AppFonts.handwritten,
    fontSize: 34,
    lineHeight: 40,
    color: "#FFFFFF",
    letterSpacing: 0.4,
  },
  brandName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "700",
    color: SystemColors.label,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  notificationDot: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Palette.accentSky,
  },
  profileAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: "hidden",
    backgroundColor: SystemColors.tertiarySystemBackground,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatar: {
    width: "100%",
    height: "100%",
  },
  homeSearch: {
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: Layout.margin,
    paddingHorizontal: 8,
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: Layout.radiusSmall,
    borderWidth: 1.2,
    borderColor: "transparent",
    marginBottom: 20,
  },
  homeSearchFocused: {
    backgroundColor: SystemColors.secondarySystemFill,
  },
  homeSearchInput: {
    flex: 1,
    paddingVertical: 0,
    ...TextStyles.body,
    color: SystemColors.label,
  },
  featuredStory: {
    height: 360,
    marginHorizontal: Layout.margin,
    marginBottom: 8,
    borderRadius: Layout.radiusXL,
    overflow: "hidden",
    backgroundColor: SystemColors.secondarySystemBackground,
  },
  featuredStoryImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  featuredStoryOverlay: {
    ...StyleSheet.absoluteFill,
  },
  featuredStoryContent: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 20,
    alignItems: "flex-start",
  },
  featuredStoryBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  featuredStoryBadgeText: {
    ...TextStyles.caption1,
    fontWeight: "600",
    color: "#FFFFFF", // on a photo: stays white in both appearances
  },
  featuredStoryQuote: {
    ...TextStyles.title2,
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    marginBottom: 6,
  },
  featuredStoryMentor: {
    ...TextStyles.subheadline,
    color: "rgba(235, 235, 245, 0.8)",
  },
  watchStoryButton: {
    minHeight: Layout.minTouch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 18,
    marginTop: 14,
    borderRadius: Layout.minTouch / 2,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.35)",
  },
  watchStoryText: {
    ...TextStyles.subheadline,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  emptyMentorCard: {
    minHeight: 376,
    marginHorizontal: Layout.margin,
    marginBottom: 12,
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  emptyMentorGradient: {
    minHeight: 376,
    paddingHorizontal: 24,
    paddingVertical: 30,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  emptyMentorInnerFrame: {
    position: "absolute",
    top: 7,
    left: 7,
    right: 7,
    bottom: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  emptyMentorQuoteWatermark: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
  },
  emptyMentorBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 22,
  },
  emptyMentorBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    boxShadow: "0px 0px 8px rgba(255, 210, 51, 0.75)",
  },
  emptyMentorBadgeText: {
    fontSize: 12.5,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  emptyMentorQuote: {
    fontSize: 22,
    lineHeight: 31,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 0,
    maxWidth: 310,
  },
  emptyMentorDivider: {
    width: 36,
    height: 3,
    borderRadius: 1.5,
    marginVertical: 18,
    boxShadow: "0px 0px 10px rgba(255, 200, 21, 0.45)",
  },
  emptyMentorSubtitle: {
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 280,
  },
  emptyMentorCtaWrap: {
    width: "100%",
    maxWidth: 310,
    marginTop: 24,
    borderRadius: 999,
    overflow: "hidden",
    boxShadow: "0px 8px 24px rgba(255, 212, 26, 0.28)",
  },
  emptyMentorCtaGradient: {
    minHeight: 50,
    paddingHorizontal: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
  },
  emptyMentorCtaText: {
    color: "#111113",
    fontSize: 15.5,
    fontWeight: "700",
  },
  mentorSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Layout.margin,
    marginTop: 24,
    marginBottom: 8,
  },
  mentorSectionTitle: {
    ...TextStyles.title2,
    color: SystemColors.label,
    flexShrink: 1,
  },
  mentorSectionActionTouch: {
    minHeight: Layout.minTouch,
    justifyContent: "center",
    paddingLeft: 8,
  },
  mentorSectionAction: {
    ...TextStyles.body,
    color: SystemColors.blue,
  },
  noMentorsText: {
    ...TextStyles.subheadline,
    color: SystemColors.secondaryLabel,
    paddingHorizontal: Layout.margin,
  },

  /* Quick Actions Bar */
  quickActionsContainer: {
    marginBottom: 10,
  },
  quickActionsScroll: {
    paddingHorizontal: Layout.margin,
    paddingTop: 6,
    paddingBottom: 10,
  },

  mentorsDarkSection: {
    marginBottom: 8,
  },
  mentorsScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
    marginBottom: 4,
  },

  /* 6. A Lesson I Carry (Mint Mist) */
  lessonSection: {
    marginHorizontal: Layout.margin,
    marginTop: 24,
    marginBottom: 8,
  },
  lessonCard: {
    borderRadius: Layout.radiusLarge,
    padding: 20,
    backgroundColor: SystemColors.secondarySystemBackground,
    position: "relative",
  },
  lessonWaxSeal: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255, 214, 10, 0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  lessonHeaderLabel: {
    ...TextStyles.footnote,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
    marginBottom: 10,
  },
  lessonQuoteText: {
    ...TextStyles.title3,
    fontWeight: "400",
    lineHeight: 27,
    color: SystemColors.label,
    fontFamily: AppFonts.body,
  },
  lessonAuthorRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tealDividerLine: {
    width: 16,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: SystemColors.secondaryLabel,
  },
  lessonAuthor: {
    ...TextStyles.subheadline,
    color: SystemColors.secondaryLabel,
    flexShrink: 1,
  },

  /* Filter Row */
  filterRow: {
    paddingHorizontal: Layout.margin,
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemFill,
  },
  filterPillActive: {
    backgroundColor: SystemColors.label,
  },
  filterText: {
    ...TextStyles.subheadline,
    fontWeight: "500",
    color: SystemColors.label,
  },
  filterTextActive: {
    color: SystemColors.inverseLabel,
    fontWeight: "600",
  },

  /* Memory Wall Cards */
  memoryWallContainer: {
    paddingHorizontal: Layout.margin,
  },

  /* 5. Add Memory Callout (Ocean Teal Button) */
  addCalloutWrapper: {
    marginHorizontal: Layout.margin,
    marginTop: 12,
    marginBottom: 24,
  },
  addCalloutBtn: {
    borderRadius: Layout.radiusLarge,
    overflow: "hidden",
  },
  addCalloutGradient: {
    backgroundColor: SystemColors.secondarySystemBackground,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    minHeight: 72,
    gap: 12,
  },
  addCalloutIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255, 214, 10, 0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  addCalloutTextWrap: {
    flex: 1,
  },
  addCalloutTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },
  addCalloutSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
  },

  /* 11. Daily Prompt (Mint Mist Surface) */
  promptSection: {
    marginHorizontal: Layout.margin,
    marginBottom: 24,
  },
  promptCard: {
    padding: 20,
    borderRadius: Layout.radiusLarge,
    backgroundColor: SystemColors.secondarySystemBackground,
  },
  promptHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  promptTag: {
    ...TextStyles.footnote,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },
  promptQuestion: {
    ...TextStyles.body,
    color: SystemColors.label,
    marginBottom: 14,
  },
  promptInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: Layout.radiusMedium,
    paddingLeft: 14,
    minHeight: Layout.controlHeight,
  },
  promptInput: {
    flex: 1,
    ...TextStyles.body,
    color: SystemColors.label,
    paddingVertical: 10,
  },
  promptSubmitBtn: {
    width: Layout.minTouch,
    height: Layout.minTouch,
    justifyContent: "center",
    alignItems: "center",
  },
  promptSuccessBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(48, 209, 88, 0.15)",
    padding: 12,
    borderRadius: Layout.radiusSmall,
  },
  promptSuccessText: {
    ...TextStyles.subheadline,
    color: SystemColors.label,
    flexShrink: 1,
  },

  /* Voice & Achievements Scroll */
  voiceScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
  },
  webQrPrompt: {
    marginHorizontal: Layout.margin,
    marginBottom: 20,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: Layout.radiusLarge,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  webQrPromptIcon: {
    width: 56,
    height: 56,
    borderRadius: 13,
    backgroundColor: SystemColors.tertiarySystemBackground,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  webQrPromptNarrow: {
    flexWrap: "wrap",
    padding: 14,
    gap: 10,
  },
  webQrPromptIconNarrow: {
    width: 52,
    height: 52,
    borderRadius: 16,
  },
  webQrPromptCopy: {
    flex: 1,
    minWidth: 140,
    gap: 4,
  },
  webQrPromptTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
  },
  webQrPromptSubtitle: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
  },
  webQrPromptButton: {
    marginLeft: "auto",
    minHeight: Layout.minTouch,
    paddingHorizontal: 18,
    borderRadius: Layout.minTouch / 2,
    backgroundColor: SystemColors.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  webQrPromptButtonNarrow: {
    minHeight: Layout.minTouch,
  },
  webQrPromptButtonText: {
    ...TextStyles.subheadline,
    fontWeight: "600",
    color: SystemColors.label,
  },
  webQrBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: "auto",
  },
  webQrScanButton: {
    minHeight: Layout.minTouch,
    paddingHorizontal: 14,
    borderRadius: Layout.minTouch / 2,
    backgroundColor: SystemColors.tertiarySystemFill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  webQrScanButtonText: {
    ...TextStyles.subheadline,
    fontWeight: "600",
    color: SystemColors.label,
  },

  achievementsScroll: {
    paddingLeft: Layout.margin,
    paddingRight: 4,
  },
  separateRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: Layout.margin,
    marginTop: 22,
    marginBottom: 8,
  },
  separateCard: {
    flex: 1,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: Layout.radiusLarge,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  separateIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  separateTitle: {
    ...TextStyles.headline,
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
    fontSize: 15,
  },
  separateSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
    fontSize: 12,
    lineHeight: 16,
  },
  separateLinkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  separateLink: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  quickActionsFourRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: Layout.margin,
    gap: 8,
  },
  sectionBlock: {
    marginTop: 26,
  },
  eyebrowMint: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    color: Palette.accentMint,
    marginBottom: 2,
  },
  recentMemoriesScroll: {
    paddingHorizontal: Layout.margin,
    gap: 12,
  },
  recentMemoryCard: {
    width: 196,
    height: 236,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: SystemColors.secondarySystemBackground,
    position: "relative",
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  recentMemoryImg: {
    width: "100%",
    height: "100%",
  },
  recentMemoryDatePill: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  recentMemoryDateText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  recentMemoryContent: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    gap: 3,
  },
  recentMemoryTitle: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
    lineHeight: 19,
  },
  recentMemoryMentor: {
    fontSize: 12,
    fontWeight: "600",
    color: Palette.accentMint,
  },
  emptyMemoriesCard: {
    marginHorizontal: Layout.margin,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.25),
  },
  emptyMemoriesIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: alphaColor(Palette.accentMint, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  emptyMemoriesTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SystemColors.label,
  },
  emptyMemoriesSub: {
    fontSize: 12.5,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
    lineHeight: 17,
  },
  motdCard: {
    marginHorizontal: Layout.margin,
    height: 220,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: SystemColors.secondarySystemBackground,
    position: "relative",
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.25),
  },
  motdImage: {
    width: "100%",
    height: "100%",
  },
  motdBadge: {
    position: "absolute",
    top: 14,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Palette.accentMint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  motdBadgeText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#09090B",
  },
  motdContent: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    gap: 4,
  },
  motdMentor: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.accentMint,
  },
  motdTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#FFFFFF",
    fontFamily: AppFonts.displaySans,
  },
  motdStory: {
    fontSize: 13,
    color: "rgba(255,255,255,0.84)",
    lineHeight: 18,
  },
  reflectionSection: {
    marginTop: 24,
    paddingHorizontal: Layout.margin,
  },
  reflectionCard: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentAmber, 0.25),
    gap: 12,
  },
  reflectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  reflectionBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  reflectionTag: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: Palette.accentAmber,
  },
  reflectionQuestion: {
    fontSize: 16.5,
    lineHeight: 23,
    fontWeight: "600",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySerif,
  },
  reflectionSuccess: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  reflectionSuccessText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: Palette.accentMint,
  },
  reflectionInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 6,
    height: 46,
  },
  reflectionInput: {
    flex: 1,
    color: SystemColors.label,
    fontSize: 14,
  },
  reflectionSubmitBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Palette.accentMint,
    alignItems: "center",
    justifyContent: "center",
  },
  celebrateList: {
    paddingHorizontal: Layout.margin,
    gap: 10,
  },
  celebrateCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  celebrateAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: alphaColor(Palette.accentCoral, 0.55),
  },
  celebrateOccasion: {
    fontSize: 10.5,
    fontWeight: "700",
    color: Palette.accentCoral,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  celebrateName: {
    fontSize: 14.5,
    fontWeight: "700",
    color: SystemColors.label,
    marginTop: 1,
  },
  celebrateDetail: {
    fontSize: 12,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
    lineHeight: 16,
  },
  celebrateCta: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: alphaColor(Palette.accentCoral, 0.16),
  },
  celebrateCtaText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: Palette.accentCoral,
  },
  moreOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "flex-end",
  },
  moreSheet: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 10,
    borderTopWidth: 1,
    borderColor: SystemColors.hairline,
  },
  moreHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: SystemColors.opaqueSeparator,
    alignSelf: "center",
    marginBottom: 4,
  },
  moreTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
    marginBottom: 4,
  },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  moreIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  moreRowLabel: {
    fontSize: 14.5,
    fontWeight: "700",
    color: SystemColors.label,
  },
  moreRowSub: {
    fontSize: 12,
    color: SystemColors.secondaryLabel,
    marginTop: 1,
  },
  emptyMentorOrb: {
    position: "absolute",
    top: -32,
    right: -28,
    width: 118,
    height: 118,
    borderRadius: 59,
    borderWidth: 1,
  },
  journeyScroll: {
    paddingHorizontal: Layout.margin,
    gap: 12,
  },
  journeyChipCard: {
    width: 118,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
    gap: 6,
  },
  journeyAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: alphaColor(Palette.accentMint, 0.55),
  },
  journeyName: {
    fontSize: 13,
    fontWeight: "700",
    color: SystemColors.label,
    textAlign: "center",
  },
  journeyRole: {
    fontSize: 11.5,
    color: SystemColors.secondaryLabel,
    textAlign: "center",
  },
  journeySlotCard: {
    width: 132,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
    gap: 6,
  },
  journeySlotIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  voicePromptCard: {
    marginHorizontal: Layout.margin,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: alphaColor(Palette.accentMint, 0.22),
  },
  voicePromptIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: alphaColor(Palette.accentMint, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  voicePromptTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SystemColors.label,
  },
  voicePromptSub: {
    fontSize: 12.5,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
    lineHeight: 17,
  },
  // Progressive Responsive Layout (Tablet / Laptop / Desktop / Large Desktop)
  scrollContentWide: {
    paddingTop: 18,
    paddingHorizontal: 12,
  },
  responsivePageFrame: {
    width: "100%",
    maxWidth: 920,
    alignSelf: "center",
  },
  responsivePageFrameSplit: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 28,
    maxWidth: 1180,
    paddingHorizontal: 12,
  },
  responsivePageFrameLarge: {
    maxWidth: 1320,
    gap: 34,
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
  },
  mainColumnSplit: {
    flex: 1,
    minWidth: 0,
  },
  desktopGreetingWrap: {
    flex: 1,
    gap: 2,
    paddingRight: 12,
  },
  desktopGreetingTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
    letterSpacing: -0.4,
  },
  desktopGreetingSub: {
    fontSize: 13.5,
    color: SystemColors.secondaryLabel,
  },
  celebrateTabletGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  celebrateCardTablet: {
    width: "48.8%",
  },
  celebrateCardCompact: {
    padding: 12,
    gap: 10,
  },
  rightCompanionPanel: {
    width: 316,
    gap: 18,
    paddingTop: 6,
  },
  rightPanelSection: {
    marginTop: 0,
  },
  rightPanelHeader: {
    paddingHorizontal: 0,
    marginBottom: 10,
  },
  rightPanelTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  rightPanelList: {
    paddingHorizontal: 0,
    gap: 10,
  },
  rightQuickCard: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
    gap: 10,
  },
  rightQuickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  rightQuickTile: {
    width: "48.2%",
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  rightQuickIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rightQuickLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: SystemColors.label,
    textAlign: "center",
  },
  webQrPromptRightPanel: {
    marginHorizontal: 0,
    marginTop: 0,
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
  },
  webQrBtnRowRightPanel: {
    marginLeft: 0,
    width: "100%",
    justifyContent: "flex-start",
  },
  homeSeeAllLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingLeft: 8,
  },
  homeSeeAllText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#7DD3FC",
  },
});