import React, { useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { AppFonts, Layout, SystemColors, TextStyles } from "@/constants/theme";
import { getAuthToken } from "@/services/api";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { languageService } from "@/i18n";

// HIG › Onboarding: show a splash "just long enough for people to absorb the
// information at a glance". Tap anywhere to skip.
const SPLASH_DURATION = Platform.OS === "web" ? 1000 : 1500;

export default function SplashScreen() {
  const insets = useSafeAreaInsets();
  const hasNavigated = useRef(false);
  const useNative = Platform.OS !== "web";
  const reduceMotion = useReduceMotion();

  const logoOpacity = useMemo(() => new Animated.Value(0), []);
  const logoScale = useMemo(() => new Animated.Value(0.92), []);
  const eyebrowOpacity = useMemo(() => new Animated.Value(0), []);
  const eyebrowSlide = useMemo(() => new Animated.Value(28), []);
  const titleOpacity = useMemo(() => new Animated.Value(0), []);
  const titleSlide = useMemo(() => new Animated.Value(28), []);
  const taglineOpacity = useMemo(() => new Animated.Value(0), []);
  const taglineSlide = useMemo(() => new Animated.Value(28), []);
  const progressAnim = useMemo(() => new Animated.Value(0), []);

  const navigateNext = React.useCallback(async () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;
    await languageService.initialize();
    const lang = languageService.get();
    const token = await getAuthToken().catch(() => null);
    router.replace((token ? `/${lang}/home` : `/${lang}/onboarding`) as never);
  }, []);

  useEffect(() => {
    // Resume immediately when already signed in.
    Promise.all([languageService.initialize(), getAuthToken().catch(() => null)])
      .then(([, token]) => {
        if (token && !hasNavigated.current) {
          hasNavigated.current = true;
          const lang = languageService.get();
          router.replace(`/${lang}/home` as never);
        }
      })
      .catch(() => {});

    if (reduceMotion) {
      logoOpacity.setValue(1);
      logoScale.setValue(1);
      eyebrowOpacity.setValue(1);
      eyebrowSlide.setValue(0);
      titleOpacity.setValue(1);
      titleSlide.setValue(0);
      taglineOpacity.setValue(1);
      taglineSlide.setValue(0);
    } else {
      const revealText = (opacity: Animated.Value, slide: Animated.Value) =>
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: 580,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
          Animated.timing(slide, {
            toValue: 0,
            duration: 580,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ]);

      Animated.parallel([
        Animated.parallel([
          Animated.timing(logoOpacity, { toValue: 1, duration: 350, useNativeDriver: useNative }),
          Animated.timing(logoScale, {
            toValue: 1,
            duration: 350,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: useNative,
          }),
        ]),
        Animated.stagger(140, [
          revealText(eyebrowOpacity, eyebrowSlide),
          revealText(titleOpacity, titleSlide),
          revealText(taglineOpacity, taglineSlide),
        ]),
      ]).start();
    }

    Animated.timing(progressAnim, {
      toValue: 1,
      duration: SPLASH_DURATION,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start(() => navigateNext());
  }, [
    eyebrowOpacity,
    eyebrowSlide,
    logoOpacity,
    logoScale,
    navigateNext,
    progressAnim,
    reduceMotion,
    taglineOpacity,
    taglineSlide,
    titleOpacity,
    titleSlide,
    useNative,
  ]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Pressable
      onPress={navigateNext}
      style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom + 24, 40) }]}
      accessibilityRole="button"
      accessibilityLabel="Honour Your Mentor. Tap to continue."
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <View style={styles.center}>
        <Animated.View style={{ opacity: logoOpacity, transform: [{ scale: logoScale }] }}>
          <Image
            source={require("../../assets/images/honodem-mark.png")}
            style={styles.logoImg}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        </Animated.View>

        <View style={styles.headingSection}>
          <Animated.Text
            style={[styles.eyebrow, { opacity: eyebrowOpacity, transform: [{ translateY: eyebrowSlide }] }]}
          >
            Honour
          </Animated.Text>
          <Animated.Text
            style={[styles.titleMain, { opacity: titleOpacity, transform: [{ translateY: titleSlide }] }]}
          >
            Your Mentor
          </Animated.Text>
          <Animated.Text
            style={[styles.tagline, { opacity: taglineOpacity, transform: [{ translateY: taglineSlide }] }]}
          >
            Celebrate the mentors, teachers, and guides who helped you become who you are.
          </Animated.Text>
        </View>
      </View>

      <View style={styles.progressTrack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SystemColors.systemBackground,
    alignItems: "center",
    paddingHorizontal: Layout.marginWide,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 400,
  },
  logoImg: {
    width: 120,
    height: 110,
    marginBottom: 24,
  },
  headingSection: {
    alignItems: "center",
    width: "100%",
  },
  eyebrow: {
    fontFamily: AppFonts.displaySans,
    ...TextStyles.title3,
    fontWeight: "400",
    color: SystemColors.secondaryLabel,
  },
  titleMain: {
    fontFamily: AppFonts.displaySans,
    ...TextStyles.largeTitle,
    color: SystemColors.label,
    marginBottom: 12,
  },
  tagline: {
    fontFamily: AppFonts.body,
    ...TextStyles.body,
    color: SystemColors.secondaryLabel,
    textAlign: "center",
  },
  progressTrack: {
    width: 120,
    height: 4,
    backgroundColor: SystemColors.tertiarySystemFill,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: SystemColors.label,
    borderRadius: 2,
  },
});
