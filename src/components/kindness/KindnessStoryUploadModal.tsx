import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppFonts, Palette, SystemColors, alphaColor } from "@/constants/theme";
import MemoryVideo from "@/components/MemoryVideo";
import {
  kindnessService,
  type KindnessMediaType,
  type KindnessSectionId,
  type KindnessVideo,
} from "@/services/kindnessService";
import { userProfileService } from "@/services/userProfileService";

const KINDNESS_HASHTAGS = [
  "#InspireToday",
  "#OutOfKindness",
  "#ThankATeacher",
  "#PayItForward",
  "#CommunityCare",
];

interface KindnessStoryUploadModalProps {
  visible: boolean;
  initialSection?: KindnessSectionId;
  onClose: () => void;
  onPublished: (story: KindnessVideo) => void;
}

export default function KindnessStoryUploadModal({
  visible,
  initialSection = "inspire",
  onClose,
  onPublished,
}: KindnessStoryUploadModalProps) {
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<KindnessSectionId>(initialSection);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<KindnessMediaType>("image");
  const [duration, setDuration] = useState("0:45");
  const [caption, setCaption] = useState("");
  const [title, setTitle] = useState("");
  const [mentorName, setMentorName] = useState("");
  const [hashtag, setHashtag] = useState(KINDNESS_HASHTAGS[0]);
  const [picking, setPicking] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // Web camera recording state
  const [webRecordingStream, setWebRecordingStream] = useState<MediaStream | null>(null);
  const [webRecordingActive, setWebRecordingActive] = useState(false);
  const webRecorderRef = useRef<MediaRecorder | null>(null);
  const webRecordingChunksRef = useRef<Blob[]>([]);
  const webRecordingStartedAtRef = useRef(0);
  const webPreviewVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (visible) {
      setSection(initialSection);
      setMediaUri(null);
      setMediaType("image");
      setDuration("0:45");
      setCaption("");
      setTitle("");
      setMentorName("");
      setHashtag(initialSection === "inspire" ? "#InspireToday" : "#OutOfKindness");
      setShowPreview(false);
      setUploadProgress(null);
    }
  }, [visible, initialSection]);

  useEffect(() => {
    if (Platform.OS === "web" && webPreviewVideoRef.current && webRecordingStream) {
      webPreviewVideoRef.current.srcObject = webRecordingStream;
    }
  }, [webRecordingStream]);

  const stopWebRecording = () => {
    if (webRecorderRef.current?.state === "recording") {
      webRecorderRef.current.stop();
    }
  };

  const handleClose = () => {
    stopWebRecording();
    if (uploadProgress !== null) return;
    onClose();
  };

  const handlePickMedia = async (fromCamera: boolean) => {
    try {
      setPicking(true);
      if (fromCamera && Platform.OS !== "web") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("Camera Access", "Please allow camera access to capture your kindness story.");
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images", "videos"],
            quality: 0.85,
            videoMaxDuration: 90,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images", "videos"],
            quality: 0.85,
          });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        const isVid = asset.type === "video";
        setMediaType(isVid ? "video" : "image");
        setMediaUri(asset.uri);
        if (isVid && asset.duration) {
          const secs = Math.max(1, Math.round(asset.duration / 1000));
          setDuration(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`);
        } else {
          setDuration("0:06");
        }
      }
    } catch {
      Alert.alert("Media Error", "Unable to load selected photo or video.");
    } finally {
      setPicking(false);
    }
  };

  const handleRecordWebVideo = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      Alert.alert("Recording Unavailable", "This browser does not support camera recording.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(
        (type) => MediaRecorder.isTypeSupported(type)
      );
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      webRecordingChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) webRecordingChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(webRecordingChunksRef.current, {
          type: recorder.mimeType || "video/webm",
        });
        const recordingUrl = URL.createObjectURL(blob);
        setMediaType("video");
        setMediaUri(recordingUrl);
        const elapsedSeconds = Math.max(
          1,
          Math.round((Date.now() - webRecordingStartedAtRef.current) / 1000)
        );
        setDuration(
          `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, "0")}`
        );
        stream.getTracks().forEach((track) => track.stop());
        setWebRecordingStream(null);
        setWebRecordingActive(false);
        webRecorderRef.current = null;
      };
      webRecordingStartedAtRef.current = Date.now();
      webRecorderRef.current = recorder;
      setWebRecordingStream(stream);
      recorder.start();
      setWebRecordingActive(true);
    } catch (error) {
      Alert.alert(
        "Camera Access",
        error instanceof Error ? error.message : "Allow camera access to record a story."
      );
    }
  };

  const handlePublish = () => {
    const finalCaption = caption.trim();
    const finalTitle = title.trim() || finalCaption.slice(0, 60) || "My Act of Kindness";
    if (!mediaUri && !finalCaption) {
      Alert.alert("Add Photo, Video, or Caption", "Please add a photo/video or write a short caption.");
      return;
    }

    setUploadProgress(15);
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev === null) return null;
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return Math.min(100, prev + 25);
      });
    }, 140);

    setTimeout(() => {
      clearInterval(interval);
      const profile = userProfileService.getProfile();
      const fallbackMedia =
        "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=900&auto=format&fit=crop&q=80";
      const finalMediaType: KindnessMediaType = mediaUri ? mediaType : "image";
      const finalMediaUri = mediaUri || fallbackMedia;

      const created = kindnessService.addVideo({
        section,
        title: finalTitle,
        creatorName: profile.name || "Kind Member",
        creatorAvatar: profile.avatarUri || undefined,
        mentorName: mentorName.trim() || undefined,
        location: "Local Community",
        duration: finalMediaType === "video" ? duration : "0:06",
        mediaType: finalMediaType,
        videoUri: finalMediaUri,
        thumbnailUri: finalMediaType === "image" ? finalMediaUri : undefined,
        story: finalCaption || "Shared an act of kindness on Honodem.",
        hashtag,
      });

      setUploadProgress(null);
      onPublished(created);
    }, 680);
  };

  const profile = userProfileService.getProfile();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View>
              <Text style={styles.headerTitle}>
                {showPreview ? "Story Preview" : "Share Your Kindness Story"}
              </Text>
              <Text style={styles.headerSub}>
                {showPreview
                  ? "Review how your story will appear to the community"
                  : "Upload a photo or video moment to inspire others"}
              </Text>
            </View>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={SystemColors.label} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {showPreview ? (
              <View style={styles.previewWrap}>
                <View style={styles.previewCard}>
                  {mediaUri ? (
                    mediaType === "video" ? (
                      <MemoryVideo uri={mediaUri} style={styles.previewMedia} />
                    ) : (
                      <Image
                        source={{ uri: mediaUri }}
                        style={styles.previewMedia}
                        resizeMode="cover"
                      />
                    )
                  ) : (
                    <LinearGradient
                      colors={[
                        alphaColor(Palette.accentPink, 0.45),
                        alphaColor(Palette.accentPurple, 0.45),
                        "#141418",
                      ]}
                      style={[styles.previewMedia, styles.previewTextFallback]}
                    >
                      <Ionicons name="heart" size={40} color={Palette.accentMint} />
                    </LinearGradient>
                  )}

                  <LinearGradient
                    colors={["rgba(0,0,0,0.6)", "transparent", "rgba(0,0,0,0.85)"]}
                    style={[StyleSheet.absoluteFill, { pointerEvents: "none" }]}
                  />

                  <View style={styles.previewTopRow}>
                    <View style={styles.previewUser}>
                      {profile.avatarUri ? (
                        <Image source={{ uri: profile.avatarUri }} style={styles.previewAvatar} />
                      ) : (
                        <View style={[styles.previewAvatar, styles.previewAvatarFallback]}>
                          <Text style={styles.previewAvatarInitial}>
                            {(profile.name || "Y").charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View>
                        <Text style={styles.previewName}>{profile.name || "You"}</Text>
                        <Text style={styles.previewTag}>{hashtag}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.previewBottom}>
                    {title.trim() ? (
                      <Text style={styles.previewTitle}>{title.trim()}</Text>
                    ) : null}
                    <Text style={styles.previewCaption}>
                      {caption.trim() || "Shared an act of kindness on Honodem."}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setShowPreview(false)}
                  style={styles.editBackBtn}
                  disabled={uploadProgress !== null}
                >
                  <Ionicons name="create-outline" size={16} color={SystemColors.label} />
                  <Text style={styles.editBackText}>Back to Edit</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.formBody}>
                {/* Category Switch */}
                <View style={styles.sectionSwitchRow}>
                  <TouchableOpacity
                    onPress={() => setSection("inspire")}
                    style={[
                      styles.sectionSwitchBtn,
                      section === "inspire" && styles.sectionSwitchActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sectionSwitchText,
                        section === "inspire" && styles.sectionSwitchTextActive,
                      ]}
                    >
                      Inspire Someone Today
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSection("out_of_kindness")}
                    style={[
                      styles.sectionSwitchBtn,
                      section === "out_of_kindness" && styles.sectionSwitchActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.sectionSwitchText,
                        section === "out_of_kindness" && styles.sectionSwitchTextActive,
                      ]}
                    >
                      Out of Kindness
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Media Picker */}
                <Text style={styles.label}>Photo or Video</Text>
                <View style={styles.mediaActionRow}>
                  <TouchableOpacity
                    onPress={() => handlePickMedia(false)}
                    style={styles.mediaBtn}
                    disabled={picking}
                  >
                    <Ionicons name="images-outline" size={18} color={Palette.accentCyan} />
                    <Text style={styles.mediaBtnText}>
                      {picking ? "Loading..." : "Choose Photo / Video"}
                    </Text>
                  </TouchableOpacity>

                  {Platform.OS === "web" ? (
                    <TouchableOpacity
                      onPress={webRecordingActive ? stopWebRecording : handleRecordWebVideo}
                      style={[styles.mediaBtn, webRecordingActive && styles.mediaBtnRecording]}
                    >
                      <Ionicons
                        name={webRecordingActive ? "stop-circle" : "videocam-outline"}
                        size={18}
                        color={webRecordingActive ? Palette.accentPink : Palette.accentMint}
                      />
                      <Text style={styles.mediaBtnText}>
                        {webRecordingActive ? "Stop Recording" : "Record Video"}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => handlePickMedia(true)}
                      style={styles.mediaBtn}
                      disabled={picking}
                    >
                      <Ionicons name="camera-outline" size={18} color={Palette.accentMint} />
                      <Text style={styles.mediaBtnText}>Camera</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {Platform.OS === "web" && webRecordingActive && (
                  <View style={styles.webRecPreview}>
                    <video
                      ref={webPreviewVideoRef}
                      autoPlay
                      muted
                      playsInline
                      style={{ width: "100%", height: 180, objectFit: "cover", borderRadius: 12 }}
                    />
                  </View>
                )}

                {mediaUri && (
                  <View style={styles.selectedMediaBox}>
                    {mediaType === "video" ? (
                      <MemoryVideo uri={mediaUri} style={styles.selectedMediaThumb} />
                    ) : (
                      <Image
                        source={{ uri: mediaUri }}
                        style={styles.selectedMediaThumb}
                        resizeMode="cover"
                      />
                    )}
                    <TouchableOpacity
                      onPress={() => setMediaUri(null)}
                      style={styles.removeMediaBtn}
                    >
                      <Ionicons name="trash-outline" size={14} color="#FFFFFF" />
                      <Text style={styles.removeMediaText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Caption */}
                <Text style={styles.label}>Short Caption</Text>
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  placeholder="Share what happened or who inspired this kindness..."
                  placeholderTextColor={SystemColors.placeholderText}
                  style={[styles.input, styles.textArea]}
                  multiline
                  maxLength={220}
                />

                {/* Optional Title & Mentor */}
                <Text style={styles.label}>Story Headline (optional)</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g., Thanking Mrs. Sharma with handwritten notes"
                  placeholderTextColor={SystemColors.placeholderText}
                  style={styles.input}
                  maxLength={80}
                />

                <Text style={styles.label}>Mentor Honoured (optional)</Text>
                <TextInput
                  value={mentorName}
                  onChangeText={setMentorName}
                  placeholder="e.g., Coach Miller, Prof. Ruiz"
                  placeholderTextColor={SystemColors.placeholderText}
                  style={styles.input}
                  maxLength={60}
                />

                {/* Kindness Hashtag */}
                <Text style={styles.label}>Kindness Tag</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hashtagRow}
                >
                  {KINDNESS_HASHTAGS.map((tag) => {
                    const active = hashtag === tag;
                    return (
                      <TouchableOpacity
                        key={tag}
                        onPress={() => setHashtag(tag)}
                        style={[styles.hashtagChip, active && styles.hashtagChipActive]}
                      >
                        <Text style={[styles.hashtagText, active && styles.hashtagTextActive]}>
                          {tag}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Upload Progress Indicator */}
            {uploadProgress !== null && (
              <View style={styles.progressBox}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>Publishing your story...</Text>
                  <Text style={styles.progressPct}>{uploadProgress}%</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${uploadProgress}%` }]} />
                </View>
              </View>
            )}

            {/* Footer Buttons */}
            <View style={styles.footerRow}>
              {!showPreview && (
                <TouchableOpacity
                  onPress={() => setShowPreview(true)}
                  style={styles.previewBtn}
                  disabled={uploadProgress !== null}
                >
                  <Ionicons name="eye-outline" size={16} color={SystemColors.label} />
                  <Text style={styles.previewBtnText}>Preview</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={handlePublish}
                style={[styles.publishBtn, uploadProgress !== null && { opacity: 0.7 }]}
                disabled={uploadProgress !== null}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[Palette.accentMint, Palette.accentCyan]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.publishGradient}
                >
                  <Ionicons name="sparkles" size={16} color="#09090B" />
                  <Text style={styles.publishBtnText}>
                    {uploadProgress !== null ? "Publishing..." : "Publish Story"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.72)",
  },
  sheet: {
    backgroundColor: SystemColors.secondarySystemBackground,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: "90%",
    borderTopWidth: 1,
    borderColor: SystemColors.hairline,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: SystemColors.opaqueSeparator,
    alignSelf: "center",
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  headerSub: {
    fontSize: 12.5,
    color: SystemColors.secondaryLabel,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SystemColors.tertiarySystemBackground,
    alignItems: "center",
    justifyContent: "center",
  },
  formBody: {
    gap: 10,
  },
  sectionSwitchRow: {
    flexDirection: "row",
    gap: 8,
  },
  sectionSwitchBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderWidth: 1,
    borderColor: "transparent",
  },
  sectionSwitchActive: {
    backgroundColor: alphaColor(Palette.accentMint, 0.16),
    borderColor: alphaColor(Palette.accentMint, 0.5),
  },
  sectionSwitchText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },
  sectionSwitchTextActive: {
    color: Palette.accentMint,
    fontWeight: "700",
  },
  label: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
    marginTop: 4,
  },
  mediaActionRow: {
    flexDirection: "row",
    gap: 10,
  },
  mediaBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  mediaBtnRecording: {
    borderColor: Palette.accentPink,
    backgroundColor: alphaColor(Palette.accentPink, 0.14),
  },
  mediaBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: SystemColors.label,
  },
  webRecPreview: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  selectedMediaBox: {
    position: "relative",
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  selectedMediaThumb: {
    width: "100%",
    height: 180,
    borderRadius: 14,
  },
  removeMediaBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  removeMediaText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  input: {
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: SystemColors.label,
    fontSize: 14,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  textArea: {
    minHeight: 78,
    textAlignVertical: "top",
  },
  hashtagRow: {
    gap: 8,
    paddingVertical: 4,
  },
  hashtagChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  hashtagChipActive: {
    backgroundColor: alphaColor(Palette.accentMint, 0.18),
    borderColor: Palette.accentMint,
  },
  hashtagText: {
    fontSize: 12,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },
  hashtagTextActive: {
    color: Palette.accentMint,
    fontWeight: "700",
  },
  previewWrap: {
    gap: 12,
    alignItems: "center",
  },
  previewCard: {
    width: "100%",
    maxWidth: 320,
    height: 420,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#0B0B0F",
    position: "relative",
    borderWidth: 1,
    borderColor: SystemColors.hairline,
  },
  previewMedia: {
    width: "100%",
    height: "100%",
  },
  previewTextFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  previewTopRow: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
  },
  previewUser: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  previewAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  previewAvatarFallback: {
    backgroundColor: Palette.accentMint,
    alignItems: "center",
    justifyContent: "center",
  },
  previewAvatarInitial: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111111",
  },
  previewName: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  previewTag: {
    fontSize: 11,
    fontWeight: "600",
    color: Palette.accentMint,
  },
  previewBottom: {
    position: "absolute",
    bottom: 16,
    left: 14,
    right: 14,
    gap: 4,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  previewCaption: {
    fontSize: 13,
    color: "rgba(255,255,255,0.9)",
    lineHeight: 18,
  },
  editBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  editBackText: {
    fontSize: 13,
    fontWeight: "600",
    color: SystemColors.label,
  },
  progressBox: {
    marginTop: 14,
    gap: 6,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: Palette.accentMint,
  },
  progressPct: {
    fontSize: 12.5,
    fontWeight: "700",
    color: SystemColors.label,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: SystemColors.tertiarySystemBackground,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: Palette.accentMint,
    borderRadius: 3,
  },
  footerRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  previewBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    height: 46,
    borderRadius: 14,
    backgroundColor: SystemColors.tertiarySystemBackground,
  },
  previewBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: SystemColors.label,
  },
  publishBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    overflow: "hidden",
  },
  publishGradient: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  publishBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#09090B",
  },
});
