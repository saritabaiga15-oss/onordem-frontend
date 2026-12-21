import React, { useState } from "react";
import { ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { AppFonts, Layout, Palette, SystemColors, TextStyles } from "@/constants/theme";
import BottomNavigation from "@/components/home/BottomNavigation";
import KindnessVideoSections from "@/components/kindness/KindnessVideoSections";
import { useResponsive } from "@/hooks/useResponsive";
import { useT } from "@/i18n";
import type { KindnessSectionId } from "@/services/kindnessService";

export default function KindnessScreen() {
  const insets = useSafeAreaInsets();
  const { isMobile } = useResponsive();
  const t = useT();
  const [filter, setFilter] = useState<"all" | KindnessSectionId>("all");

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
            {t("kindness.hubTitle")}
          </Text>
          <Text style={styles.headerSub}>{t("kindness.hubSubtitle")}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/donate" as never)}
          style={styles.careLinkBtn}
          activeOpacity={0.8}
        >
          <Ionicons name="medkit-outline" size={14} color={Palette.accentCoral} />
          <Text style={styles.careLinkText}>{t("nav.donate")}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { id: "all", label: "All Stories" },
            { id: "inspire", label: "Inspire Someone Today" },
            { id: "out_of_kindness", label: "Out of Kindness" },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              style={[styles.filterPill, active && styles.filterPillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          {
            paddingBottom: isMobile ? Math.max(insets.bottom + 84, 110) : Math.max(insets.bottom + 24, 36),
            paddingTop: 8,
          },
          !isMobile && styles.contentWide,
        ]}
      >
        <KindnessVideoSections variant="hub" activeSectionFilter={filter} />
      </ScrollView>

      <BottomNavigation activeTab="discover" />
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
    maxWidth: 1140,
    width: "100%",
    alignSelf: "center",
  },
  contentWide: {
    maxWidth: 1140,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 12,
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
  careLinkBtn: {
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
  careLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: Palette.accentCoral,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: Layout.margin,
    paddingBottom: 10,
    maxWidth: 1140,
    width: "100%",
    alignSelf: "center",
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: SystemColors.tertiarySystemFill,
  },
  filterPillActive: {
    backgroundColor: SystemColors.label,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: SystemColors.secondaryLabel,
  },
  filterTextActive: {
    color: SystemColors.inverseLabel,
    fontWeight: "700",
  },
});
