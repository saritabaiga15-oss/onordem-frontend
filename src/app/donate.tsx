import React from "react";
import { ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { AppFonts, Layout, Palette, SystemColors, TextStyles } from "@/constants/theme";
import BottomNavigation from "@/components/home/BottomNavigation";
import MentorCareSection from "@/components/donations/MentorCareSection";
import { useT } from "@/i18n";

export default function DonateScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { mentorName } = useLocalSearchParams<{ mentorName?: string }>();

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel={t("nav.back")}
        >
          <Ionicons name="chevron-back" size={22} color={SystemColors.blue} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            {t("donate.sectionTitle")}
          </Text>
          <Text style={styles.headerSub}>{t("donate.sectionSubtitle")}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/kindness" as never)}
          style={styles.kindnessLinkBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="videocam-outline" size={14} color={Palette.accentAmber} />
          <Text style={styles.kindnessLinkText}>{t("nav.kindness")}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom + 84, 110),
          paddingTop: 10,
          width: "100%",
          maxWidth: 1140,
          alignSelf: "center",
        }}
      >
        <MentorCareSection
          variant="hub"
          prefillMentorName={typeof mentorName === "string" ? mentorName : undefined}
        />
      </ScrollView>

      <BottomNavigation activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: SystemColors.systemBackground,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Layout.margin,
    paddingVertical: 12,
    gap: 10,
    width: "100%",
    maxWidth: 1140,
    alignSelf: "center",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SystemColors.secondarySystemBackground,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    ...TextStyles.title3,
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  headerSub: {
    ...TextStyles.footnote,
    color: SystemColors.secondaryLabel,
  },
  kindnessLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: SystemColors.secondarySystemBackground,
    borderWidth: 1,
    borderColor: SystemColors.separator,
  },
  kindnessLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.accentAmber,
  },
});
