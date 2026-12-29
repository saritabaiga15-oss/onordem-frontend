import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { AppFonts, Palette, alphaColor } from "@/constants/theme";
import AudioPlaybackControls from "./AudioPlaybackControls";

export interface RecordedVoiceNote {
  uri: string;
  durationSeconds: number;
  title: string;
  mentorName: string;
}

interface VoiceRecorderModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (recording: RecordedVoiceNote) => void;
}

const WAVE_BAR_COUNT = 18;
const IDLE_BAR_HEIGHTS = [10, 14, 22, 16, 28, 18, 32, 20, 26, 34, 22, 18, 28, 16, 24, 14, 18, 10];
const VOICE_MOODS = [
  { id: "gratitude", label: "Gratitude", icon: "heart-outline" as const },
  { id: "thank-you", label: "Thank You", icon: "sparkles-outline" as const },
  { id: "story", label: "Story", icon: "book-outline" as const },
  { id: "wish", label: "Wish", icon: "star-outline" as const },
];

function AnimatedWaveform({ isRecording }: { isRecording: boolean }) {
  const bars = useRef(
    IDLE_BAR_HEIGHTS.map((h) => new Animated.Value(h))
  ).current;

  useEffect(() => {
    if (!isRecording) {
      bars.forEach((bar, i) => {
        Animated.timing(bar, {
          toValue: Math.max(8, IDLE_BAR_HEIGHTS[i] * 0.55),
          duration: 240,
          useNativeDriver: false,
        }).start();
      });
      return;
    }

    const animations = bars.map((bar, i) => {
      const peak = 18 + ((i * 13) % 34);
      const trough = 8 + ((i * 7) % 10);
      const speed = 260 + (i % 5) * 90;
      return Animated.loop(
        Animated.sequence([
          Animated.timing(bar, {
            toValue: peak,
            duration: speed,
            useNativeDriver: false,
          }),
          Animated.timing(bar, {
            toValue: trough,
            duration: speed + 60,
            useNativeDriver: false,
          }),
        ])
      );
    });

    animations.forEach((a) => a.start());
    return () => animations.forEach((a) => a.stop());
  }, [isRecording, bars]);

  return (
    <View style={styles.waveformRow}>
      {bars.slice(0, WAVE_BAR_COUNT).map((bar, i) => (
        <Animated.View
          key={i}
          style={[
            styles.waveBar,
            {
              height: bar,
              backgroundColor: isRecording
                ? i % 3 === 0
                  ? "#FFD60A"
                  : "#63E6E2"
                : "rgba(255,255,255,0.22)",
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function VoiceRecorderModal({
  visible,
  onClose,
  onSave,
}: VoiceRecorderModalProps) {
  const insets = useSafeAreaInsets();
  const options = useMemo(
    () =>
      Platform.OS === "web"
        ? RecordingPresets.HIGH_QUALITY
        : { ...RecordingPresets.HIGH_QUALITY, directory: "document" as const },
    []
  );
  const recorder = useAudioRecorder(options);
  const recorderState = useAudioRecorderState(recorder);
  const [title, setTitle] = useState("");
  const [mentorName, setMentorName] = useState("");
  const [selectedMood, setSelectedMood] = useState("gratitude");
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [isWorking, setIsWorking] = useState(false);

  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!recorderState.isRecording) {
      pulseScale.setValue(1);
      pulseOpacity.setValue(0.28);
      return;
    }

    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulseScale, {
            toValue: 1.38,
            duration: 950,
            useNativeDriver: false,
          }),
          Animated.timing(pulseScale, {
            toValue: 1,
            duration: 950,
            useNativeDriver: false,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pulseOpacity, {
            toValue: 0.08,
            duration: 950,
            useNativeDriver: false,
          }),
          Animated.timing(pulseOpacity, {
            toValue: 0.42,
            duration: 950,
            useNativeDriver: false,
          }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [recorderState.isRecording, pulseScale, pulseOpacity]);

  const startRecording = async () => {
    setIsWorking(true);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Microphone permission needed",
          "Allow microphone access to record a voice memory."
        );
        return;
      }
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: true,
      });
      await recorder.prepareToRecordAsync(options);
      setRecordedUri(null);
      recorder.record();
    } catch (error) {
      console.error("Unable to start voice recording:", error);
      Alert.alert(
        "Recording unavailable",
        "The microphone could not start recording. Please try again."
      );
    } finally {
      setIsWorking(false);
    }
  };

  const stopRecording = async () => {
    setIsWorking(true);
    try {
      const durationMs = recorderState.durationMillis ?? 0;
      const durationSec = (recorderState as any).currentTime ?? durationMs / 1000;
      await recorder.stop();
      const uri = (recorder as any).uri ?? null;
      if (!uri) {
        throw new Error("The recorder stopped without producing an audio file.");
      }
      setRecordedUri(uri);
      setRecordedDuration(Math.max(1, Math.round(durationSec)));
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    } catch (error) {
      console.error("Unable to finish voice recording:", error);
      Alert.alert(
        "Recording could not be saved",
        "The recording did not produce a playable audio file. Please try again."
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleSave = () => {
    if (!recordedUri) return;
    onSave({
      uri: recordedUri,
      durationSeconds: recordedDuration,
      title: title.trim() || "Voice memory",
      mentorName: mentorName.trim() || "My Mentor",
    });
    setTitle("");
    setMentorName("");
    setRecordedUri(null);
    setRecordedDuration(0);
  };

  const handleClose = async () => {
    if (recorderState.isRecording) {
      try {
        await recorder.stop();
      } catch (error) {
        console.error("Unable to stop discarded voice recording:", error);
      }
    }
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
      });
    } catch (error) {
      console.error("Unable to restore audio mode:", error);
    }
    setTitle("");
    setMentorName("");
    setRecordedUri(null);
    setRecordedDuration(0);
    onClose();
  };

  const elapsedSeconds = recorderState.isRecording
    ? recorderState.durationMillis / 1000
    : recordedDuration;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom + 20, 28) },
          ]}
        >
          <View style={styles.handle} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
            contentContainerStyle={styles.sheetContent}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.eyebrowPill}>
                  <View
                    style={[
                      styles.eyebrowDot,
                      recorderState.isRecording && styles.eyebrowDotLive,
                    ]}
                  />
                  <Text style={styles.eyebrowText}>
                    {recorderState.isRecording
                      ? "RECORDING LIVE"
                      : recordedUri
                        ? "PREVIEW READY"
                        : "VOICES THAT STAY"}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={handleClose}
                disabled={isWorking}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Close voice recorder"
              >
                <Ionicons name="close" size={20} color="#F5F5F7" />
              </TouchableOpacity>
            </View>

            <Text style={styles.heading}>Record a Voice Memory</Text>
            <Text style={styles.subheading}>
              Preserve a heartfelt thank-you or story in your own voice.
            </Text>

            {/* Studio Visualizer Stage */}
            <LinearGradient
              colors={
                recorderState.isRecording
                  ? ["#2A210D", "#121318", "#0B0C0F"]
                  : ["#141D1D", "#101216", "#0A0B0E"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.stage}
            >
              {/* Timer */}
              <Text style={styles.timerText}>{formatTime(elapsedSeconds)}</Text>

              {/* Animated Waveform */}
              <AnimatedWaveform isRecording={recorderState.isRecording} />

              {/* Central Mic / Stop Button with Double Breathing Halo */}
              <View style={styles.micStage}>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.outerHaloRing,
                    {
                      transform: [{ scale: pulseScale }],
                      opacity: pulseOpacity,
                      borderColor: recorderState.isRecording
                        ? "rgba(255, 214, 10, 0.35)"
                        : "rgba(99, 230, 226, 0.2)",
                    },
                  ]}
                />
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.pulseRing,
                    {
                      transform: [{ scale: pulseScale }],
                      opacity: pulseOpacity,
                      borderColor: recorderState.isRecording ? "#FFD60A" : "#63E6E2",
                      backgroundColor: recorderState.isRecording
                        ? "rgba(255, 214, 10, 0.14)"
                        : "rgba(99, 230, 226, 0.08)",
                    },
                  ]}
                />

                {recorderState.isRecording ? (
                  <TouchableOpacity
                    onPress={stopRecording}
                    disabled={isWorking}
                    activeOpacity={0.85}
                    style={[styles.micButton, styles.stopButtonCircle]}
                    accessibilityRole="button"
                    accessibilityLabel="Stop recording"
                  >
                    <Ionicons name="stop" size={30} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={startRecording}
                    disabled={isWorking}
                    activeOpacity={0.85}
                    style={styles.micButton}
                    accessibilityRole="button"
                    accessibilityLabel="Start voice recording"
                  >
                    <LinearGradient
                      colors={["#FFE066", "#F5B935"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.micGradientFill}
                    >
                      <Ionicons name="mic" size={34} color="#111113" />
                    </LinearGradient>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={styles.stageCaption}>
                {isWorking
                  ? "Preparing studio microphone..."
                  : recorderState.isRecording
                    ? "Listening... tap stop when you’re ready"
                    : recordedUri
                      ? "Preview below or tap mic to record again"
                      : "“Say what you wish you had told them sooner.”"}
              </Text>
            </LinearGradient>

            {/* Mood / Tone Selector Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.moodRow}
            >
              {VOICE_MOODS.map((mood) => {
                const active = selectedMood === mood.id;
                return (
                  <TouchableOpacity
                    key={mood.id}
                    onPress={() => setSelectedMood(mood.id)}
                    activeOpacity={0.8}
                    style={[styles.moodChip, active && styles.moodChipActive]}
                  >
                    <Ionicons
                      name={mood.icon}
                      size={13}
                      color={active ? "#09090B" : "rgba(235, 235, 245, 0.72)"}
                    />
                    <Text style={[styles.moodText, active && styles.moodTextActive]}>
                      {mood.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Playback preview when recorded */}
            {recordedUri && !recorderState.isRecording ? (
              <View style={styles.previewWrap}>
                <AudioPlaybackControls
                  uri={recordedUri}
                  title={title.trim() || "Voice memory"}
                  durationSeconds={recordedDuration}
                />
              </View>
            ) : null}

            {/* Clean Metadata Inputs */}
            <View style={styles.inputsWrap}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Give this recording a title..."
                placeholderTextColor="rgba(235, 235, 245, 0.38)"
                style={styles.input}
                editable={!recorderState.isRecording && !isWorking}
                accessibilityLabel="Voice memory title"
              />
              <TextInput
                value={mentorName}
                onChangeText={setMentorName}
                placeholder="Who is this for? (e.g. Mrs. Sharma)"
                placeholderTextColor="rgba(235, 235, 245, 0.38)"
                style={styles.input}
                editable={!recorderState.isRecording && !isWorking}
                accessibilityLabel="Mentor name"
              />
            </View>

            {/* Always-Visible Primary Action Bar */}
            <View style={styles.actions}>
              {recorderState.isRecording ? (
                <TouchableOpacity
                  onPress={stopRecording}
                  disabled={isWorking}
                  style={[styles.saveButton, { backgroundColor: "#FF453A" }]}
                  activeOpacity={0.86}
                  accessibilityRole="button"
                  accessibilityLabel="Stop recording"
                >
                  <Ionicons name="stop-circle" size={18} color="#FFFFFF" />
                  <Text style={[styles.saveButtonText, { color: "#FFFFFF" }]}>
                    {isWorking ? "Finishing..." : "Stop & Preview"}
                  </Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity
                    onPress={recordedUri ? startRecording : handleClose}
                    disabled={isWorking}
                    style={styles.secondaryButton}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={recordedUri ? "refresh" : "close"}
                      size={16}
                      color="#FFFFFF"
                    />
                    <Text style={styles.secondaryButtonText}>
                      {recordedUri ? "Re-record" : "Cancel"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={recordedUri ? handleSave : startRecording}
                    disabled={isWorking}
                    style={styles.saveButtonWrap}
                    activeOpacity={0.86}
                    accessibilityRole="button"
                    accessibilityLabel={recordedUri ? "Save voice memory" : "Start recording"}
                  >
                    <LinearGradient
                      colors={
                        recordedUri
                          ? [Palette.accentMint, Palette.accentCyan]
                          : ["rgba(255,255,255,0.14)", "rgba(255,255,255,0.08)"]
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.saveButtonGradient}
                    >
                      <Ionicons
                        name={recordedUri ? "bookmark" : "mic"}
                        size={16}
                        color={recordedUri ? "#09090B" : "#FFFFFF"}
                      />
                      <Text
                        style={[
                          styles.saveButtonText,
                          !recordedUri && { color: "#FFFFFF" },
                        ]}
                      >
                        {recordedUri ? "Save Voice Memory" : "Save after Recording"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </>
              )}
            </View>
            <Text style={styles.privacyHint}>
              <Ionicons name="lock-closed-outline" size={12} color="rgba(235,235,245,0.48)" />{" "}
              Private on this device until you save it.
            </Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.78)",
  },
  sheet: {
    width: "100%",
    maxWidth: 480,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: "92%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#111216",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
    borderBottomWidth: 0,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    alignSelf: "center",
    marginBottom: 14,
  },
  sheetContent: {
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  eyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.accentMint,
  },
  eyebrowDotLive: {
    backgroundColor: "#FF453A",
  },
  eyebrowText: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: "rgba(245, 245, 247, 0.88)",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
    fontFamily: AppFonts.displaySans,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  subheading: {
    color: "rgba(235, 235, 245, 0.62)",
    fontSize: 13.5,
    lineHeight: 18,
    marginBottom: 4,
  },
  stage: {
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: alphaColor("#63E6E2", 0.18),
    gap: 14,
  },
  timerText: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
    letterSpacing: 1.2,
    fontFamily: AppFonts.displaySans,
  },
  waveformRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 52,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 999,
  },
  micStage: {
    width: 108,
    height: 108,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 4,
  },
  outerHaloRing: {
    position: "absolute",
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 1,
  },
  pulseRing: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1.5,
  },
  micButton: {
    width: 78,
    height: 78,
    borderRadius: 39,
    overflow: "hidden",
    boxShadow: "0px 8px 24px rgba(245, 185, 53, 0.35)",
  },
  micGradientFill: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  stopButtonCircle: {
    backgroundColor: "#FF453A",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0px 8px 24px rgba(255, 69, 58, 0.38)",
  },
  stageCaption: {
    fontSize: 12.5,
    color: "rgba(235, 235, 245, 0.65)",
    textAlign: "center",
  },
  previewWrap: {
    marginTop: 2,
  },
  inputsWrap: {
    gap: 10,
    marginTop: 4,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    backgroundColor: "#1A1B20",
    color: "#FFFFFF",
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  secondaryButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    backgroundColor: "#1A1B20",
  },
  secondaryButtonText: {
    color: "#FFFFFF",
    fontSize: 13.5,
    fontWeight: "600",
  },
  saveButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Palette.accentMint,
  },
  saveButtonWrap: {
    flex: 1,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  saveButtonGradient: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 16,
  },
  moodRow: {
    gap: 8,
    paddingVertical: 2,
  },
  moodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  moodChipActive: {
    backgroundColor: Palette.accentMint,
    borderColor: Palette.accentMint,
  },
  moodText: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(235,235,245,0.78)",
  },
  moodTextActive: {
    color: "#09090B",
    fontWeight: "700",
  },
  saveButtonText: {
    color: "#09090B",
    fontSize: 14,
    fontWeight: "700",
  },
  privacyHint: {
    paddingVertical: 6,
    color: "rgba(235, 235, 245, 0.48)",
    fontSize: 12,
    textAlign: "center",
  },
});
