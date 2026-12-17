import AsyncStorage from "@react-native-async-storage/async-storage";

export type KindnessSectionId = "inspire" | "out_of_kindness";
export type KindnessMediaType = "video" | "image";

export interface KindnessStoryReply {
  id: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface KindnessVideo {
  id: string;
  section: KindnessSectionId;
  title: string;
  creatorName: string;
  creatorAvatar?: string;
  mentorName?: string;
  location: string;
  countryCode: string;
  duration: string;
  mediaType?: KindnessMediaType;
  videoUri: string;
  thumbnailUri: string;
  story: string;
  hashtag?: string;
  likes: number;
  isLiked?: boolean;
  views: number;
  isViewed?: boolean;
  isHighlighted?: boolean;
  replies?: KindnessStoryReply[];
  createdAt: string;
  isUserSubmitted?: boolean;
}

const STORAGE_KEY = "@honour-your-mentor/kindness_videos_v1";

const INITIAL_KINDNESS_VIDEOS: KindnessVideo[] = [
  // Section 1: Inspire Someone Today — Acts of Kindness
  {
    id: "kv-inspire-1",
    section: "inspire",
    title: "Surprising My Retired Science Teacher With 40 Alumni Letters",
    creatorName: "Aarav Mehta",
    creatorAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80",
    mentorName: "Mrs. Anita Sharma",
    location: "Jaipur, India",
    countryCode: "IN",
    duration: "0:58",
    mediaType: "video",
    hashtag: "#ThankATeacher",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&auto=format&fit=crop&q=80",
    story:
      "Ten years after graduating, our whole batch gathered letters and visited Mrs. Sharma's doorstep to thank her for staying after school so we could pass our board exams.",
    likes: 342,
    views: 2140,
    createdAt: "2026-11-28T10:15:00.000Z",
  },
  {
    id: "kv-inspire-2",
    section: "inspire",
    title: "Paying Forward Coach Miller's Free Weekend Training",
    creatorName: "Marcus Reed",
    creatorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80",
    mentorName: "Coach David Miller",
    location: "Austin, USA",
    countryCode: "US",
    duration: "1:12",
    mediaType: "video",
    hashtag: "#PayItForward",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=900&auto=format&fit=crop&q=80",
    story:
      "Coach Miller bought my first pair of running shoes when my family couldn't afford them. Today I brought 20 pairs for young runners at our neighborhood track.",
    likes: 289,
    views: 1865,
    createdAt: "2026-12-01T14:30:00.000Z",
  },
  {
    id: "kv-inspire-3",
    section: "inspire",
    title: "Rebuilding Our Village Library Shelf by Shelf",
    creatorName: "Sofia Alvarez",
    creatorAvatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80",
    mentorName: "Prof. Mateo Ruiz",
    location: "Seville, Spain",
    countryCode: "ES",
    duration: "1:04",
    mediaType: "video",
    hashtag: "#InspireToday",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=900&auto=format&fit=crop&q=80",
    story:
      "Inspired by Professor Ruiz who lent me his own books every winter, our community donated 600 storybooks and reading lamps for local students.",
    likes: 418,
    views: 2930,
    createdAt: "2026-12-05T09:00:00.000Z",
  },

  // Section 2: Out of Kindness
  {
    id: "kv-out-1",
    section: "out_of_kindness",
    title: "Delivering Warm Meals & Medicines to Our Ailing Music Teacher",
    creatorName: "Priya & Batch",
    creatorAvatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80",
    mentorName: "Mr. Harish Kapoor",
    location: "Pune, India",
    countryCode: "IN",
    duration: "1:18",
    mediaType: "video",
    hashtag: "#OutOfKindness",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=900&auto=format&fit=crop&q=80",
    story:
      "When we heard Kapoor Sir was recovering alone after knee surgery, former students created a daily meal & medication schedule out of pure kindness.",
    likes: 512,
    views: 3420,
    createdAt: "2026-12-02T17:45:00.000Z",
  },
  {
    id: "kv-out-2",
    section: "out_of_kindness",
    title: "Free Evening Coding Mentorship After Work Hours",
    creatorName: "Kenji Takahashi",
    creatorAvatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=300&auto=format&fit=crop&q=80",
    mentorName: "Ms. Hana Sato",
    location: "Osaka, Japan",
    countryCode: "JP",
    duration: "0:52",
    mediaType: "video",
    hashtag: "#CommunityCare",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=900&auto=format&fit=crop&q=80",
    story:
      "Every Thursday evening, five engineers stay back at the community center to guide first-generation students, just as Ms. Sato once guided us.",
    likes: 276,
    views: 1610,
    createdAt: "2026-12-06T12:20:00.000Z",
  },
  {
    id: "kv-out-3",
    section: "out_of_kindness",
    title: "Helping an Elderly Teacher Carry Books & Set Up Her Classroom",
    creatorName: "Clara Moreau",
    creatorAvatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&auto=format&fit=crop&q=80",
    mentorName: "Mme. Claire Laurent",
    location: "Lyon, France",
    countryCode: "FR",
    duration: "1:05",
    mediaType: "video",
    hashtag: "#SmallActsBigImpact",
    videoUri: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    thumbnailUri: "https://images.unsplash.com/photo-1508997449629-303059a039c0?w=900&auto=format&fit=crop&q=80",
    story:
      "A quiet Monday morning surprise: students arrived an hour early to organize art supplies, water the windowsill plants, and leave a warm note.",
    likes: 364,
    views: 2295,
    createdAt: "2026-12-09T08:10:00.000Z",
  },
];

type Listener = () => void;

class KindnessService {
  private videos: KindnessVideo[] = [...INITIAL_KINDNESS_VIDEOS];
  private listeners = new Set<Listener>();
  private initPromise: Promise<void> | null = null;

  private notify() {
    this.listeners.forEach((l) => l());
  }

  private async persist() {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.videos));
    } catch {
      // non-fatal
    }
  }

  async initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.videos = parsed;
            this.notify();
          }
        }
      } catch {
        // keep initial seed
      }
    })();
    return this.initPromise;
  }

  getVideos(section?: KindnessSectionId): KindnessVideo[] {
    if (!section) return this.videos;
    return this.videos.filter((v) => v.section === section);
  }

  addVideo(input: {
    section: KindnessSectionId;
    title: string;
    creatorName: string;
    creatorAvatar?: string;
    mentorName?: string;
    location: string;
    countryCode?: string;
    duration?: string;
    mediaType?: KindnessMediaType;
    videoUri: string;
    thumbnailUri?: string;
    story: string;
    hashtag?: string;
  }): KindnessVideo {
    const newVideo: KindnessVideo = {
      id: `kv-user-${Date.now()}`,
      section: input.section,
      title: input.title.trim(),
      creatorName: input.creatorName.trim() || "Kind Member",
      creatorAvatar: input.creatorAvatar || undefined,
      mentorName: input.mentorName?.trim() || undefined,
      location: input.location.trim() || "Local Community",
      countryCode: input.countryCode || "GL",
      duration: input.duration || "0:45",
      mediaType: input.mediaType || "video",
      videoUri: input.videoUri,
      thumbnailUri:
        input.thumbnailUri ||
        (input.mediaType === "image" ? input.videoUri : undefined) ||
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=900&auto=format&fit=crop&q=80",
      story: input.story.trim() || "Shared as an act of kindness on Honodem.",
      hashtag: input.hashtag?.trim() || "#Kindness",
      likes: 1,
      isLiked: false,
      views: 1,
      isViewed: false,
      isHighlighted: false,
      replies: [],
      createdAt: new Date().toISOString(),
      isUserSubmitted: true,
    };
    this.videos = [newVideo, ...this.videos];
    this.notify();
    void this.persist();
    return newVideo;
  }

  markViewed(id: string): void {
    let changed = false;
    this.videos = this.videos.map((v) => {
      if (v.id !== id || v.isViewed) return v;
      changed = true;
      return { ...v, isViewed: true };
    });
    if (changed) {
      this.notify();
      void this.persist();
    }
  }

  toggleHighlight(id: string): void {
    this.videos = this.videos.map((v) =>
      v.id === id ? { ...v, isHighlighted: !v.isHighlighted } : v
    );
    this.notify();
    void this.persist();
  }

  addReply(id: string, senderName: string, text: string): KindnessStoryReply | null {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const reply: KindnessStoryReply = {
      id: `reply-${Date.now()}`,
      senderName: senderName.trim() || "Kind Member",
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    this.videos = this.videos.map((v) =>
      v.id === id ? { ...v, replies: [...(v.replies || []), reply] } : v
    );
    this.notify();
    void this.persist();
    return reply;
  }

  toggleLike(id: string): void {
    this.videos = this.videos.map((v) => {
      if (v.id !== id) return v;
      const nextLiked = !v.isLiked;
      return {
        ...v,
        isLiked: nextLiked,
        likes: Math.max(0, v.likes + (nextLiked ? 1 : -1)),
      };
    });
    this.notify();
    void this.persist();
  }

  incrementView(id: string): void {
    this.videos = this.videos.map((v) => (v.id === id ? { ...v, views: v.views + 1 } : v));
    this.notify();
    void this.persist();
  }

  getTotalCount(): number {
    return this.videos.length;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const kindnessService = new KindnessService();
