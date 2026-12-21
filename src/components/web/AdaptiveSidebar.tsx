import React, { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppFonts, Palette, SystemColors, alphaColor } from "@/constants/theme";
import { useResponsive } from "@/hooks/useResponsive";
import { useLanguage, useT } from "@/i18n";
import {
  buildLanguagePath,
  extractLanguageFromPath,
  stripLanguagePrefix,
} from "@/utils/i18nRouting";
import { signOut } from "@/services/auth";

interface SidebarNavItem {
  key: string;
  label: string;
  path?: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  accent?: string;
  action?: "notifications";
}

const PRIMARY_ITEMS: SidebarNavItem[] = [
  {
    key: "home",
    label: "Home",
    path: "/home",
    icon: "home-outline",
    activeIcon: "home",
  },
  {
    key: "discover",
    label: "Discover",
    path: "/discover",
    icon: "compass-outline",
    activeIcon: "compass",
  },
  {
    key: "create",
    label: "Create",
    path: "/create",
    icon: "add-circle-outline",
    activeIcon: "add-circle",
  },
  {
    key: "saved",
    label: "Saved",
    path: "/saved-items",
    icon: "bookmark-outline",
    activeIcon: "bookmark",
  },
  {
    key: "profile",
    label: "Profile",
    path: "/profile",
    icon: "person-circle-outline",
    activeIcon: "person-circle",
  },
];

const SECONDARY_ITEMS: SidebarNavItem[] = [
  {
    key: "settings",
    label: "Settings",
    path: "/settings",
    icon: "settings-outline",
    activeIcon: "settings",
  },
];

function SidebarRow({
  item,
  isActive,
  isCompact,
  onPress,
}: {
  item: SidebarNavItem;
  isActive: boolean;
  isCompact: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const accent = item.accent || SystemColors.blue;
  const iconColor = isActive
    ? accent
    : hovered
      ? SystemColors.label
      : SystemColors.secondaryLabel;

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: isActive }}
      style={({ pressed }) => [
        isCompact ? styles.railItem : styles.sidebarItem,
        isActive && styles.itemActive,
        !isActive && hovered && styles.itemHovered,
        pressed && styles.itemPressed,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          isActive && { backgroundColor: alphaColor(accent, 0.16) },
        ]}
      >
        <Ionicons
          name={isActive ? item.activeIcon : item.icon}
          size={isCompact ? 22 : 20}
          color={iconColor}
        />
      </View>

      {isCompact ? (
        <Text
          style={[
            styles.railLabel,
            isActive && { color: SystemColors.label, fontWeight: "700" },
          ]}
          numberOfLines={1}
        >
          {item.key === "kindness" ? "Kindness" : item.label}
        </Text>
      ) : (
        <Text
          style={[
            styles.sidebarLabel,
            isActive && { color: SystemColors.label, fontWeight: "700" },
            !isActive && hovered && { color: SystemColors.label },
          ]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
      )}
    </Pressable>
  );
}

export default function AdaptiveSidebar() {
  const { navMode, isMounted, sidebarWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const activeLang = useLanguage();
  const t = useT();

  // Only render on tablet ("rail") and laptop/desktop ("sidebar") after client mount
  if (!isMounted || navMode === "bottom") {
    return null;
  }

  const isCompact = navMode === "rail";
  const cleanPath = stripLanguagePrefix(pathname);
  const pathHasLang = extractLanguageFromPath(pathname) !== null;
  const resolveNavPath = (target: string) =>
    pathHasLang ? buildLanguagePath(activeLang, target) : target;

  const isRouteActive = (item: SidebarNavItem) => {
    if (!item.path) return false;
    if (item.path === "/home") return cleanPath === "/home" || cleanPath === "/";
    return cleanPath === item.path || cleanPath.startsWith(`${item.path}/`);
  };

  const handlePressItem = (item: SidebarNavItem) => {
    if (item.action === "notifications") {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert("You’re all caught up on your memories.");
      } else {
        Alert.alert("Notifications", "You’re all caught up on your memories.");
      }
      return;
    }
    if (item.path) {
      router.push(resolveNavPath(item.path) as never);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (err) {
      console.warn("Sign out error:", err);
    } finally {
      const loginDest = resolveNavPath("/login");
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.href = loginDest;
      } else {
        router.replace(loginDest as never);
      }
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          width: sidebarWidth,
          paddingTop: Math.max(insets.top + 14, 18),
          paddingBottom: Math.max(insets.bottom + 14, 18),
        },
      ]}
      accessibilityLabel="Main navigation"
    >
      {/* Brand Name (no logo icon) */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => router.push(resolveNavPath("/home") as never)}
        style={[styles.brandWrap, isCompact && styles.brandWrapCompact]}
        accessibilityRole="link"
        accessibilityLabel="Honodem Home"
      >
        <Text
          style={[styles.brandWordmark, isCompact && styles.brandWordmarkCompact]}
          numberOfLines={1}
        >
          {isCompact ? "H" : "Honodem"}
        </Text>
      </TouchableOpacity>

      {/* Primary Navigation (exact 5 Honodem tabs) */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.navList,
          isCompact && styles.navListCompact,
        ]}
      >
        {PRIMARY_ITEMS.map((item) => (
          <SidebarRow
            key={item.key}
            item={item}
            isActive={isRouteActive(item)}
            isCompact={isCompact}
            onPress={() => handlePressItem(item)}
          />
        ))}
      </ScrollView>

      {/* Bottom Profile / Settings / Sign Out */}
      <View style={[styles.footerSection, isCompact && styles.footerCompact]}>
        <View style={styles.divider} />
        {SECONDARY_ITEMS.map((item) => (
          <SidebarRow
            key={item.key}
            item={item}
            isActive={isRouteActive(item)}
            isCompact={isCompact}
            onPress={() => handlePressItem(item)}
          />
        ))}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleSignOut}
          style={[styles.signOutBtn, isCompact && styles.signOutBtnCompact]}
          accessibilityRole="button"
          accessibilityLabel={t("nav.signOut")}
        >
          <Ionicons name="log-out-outline" size={18} color={SystemColors.red} />
          {!isCompact && (
            <Text style={styles.signOutText}>{t("nav.signOut")}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: "100%",
    backgroundColor: "#08090C",
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 12,
    justifyContent: "space-between",
    zIndex: 50,
  },
  brandWrap: {
    paddingHorizontal: 6,
    marginBottom: 18,
    alignItems: "flex-start",
  },
  brandWrapCompact: {
    paddingHorizontal: 0,
    alignItems: "center",
    marginBottom: 16,
  },
  brandWordmark: {
    fontFamily: AppFonts.handwritten,
    fontSize: 38,
    lineHeight: 44,
    color: "#E8B931",
    letterSpacing: 0.4,
  },
  brandWordmarkCompact: {
    fontSize: 34,
    lineHeight: 40,
    textAlign: "center",
  },
  navList: {
    gap: 4,
    paddingBottom: 12,
  },
  navListCompact: {
    alignItems: "center",
    gap: 6,
  },
  sidebarItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
  },
  railItem: {
    width: 66,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 14,
    gap: 4,
  },
  itemActive: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  itemHovered: {
    backgroundColor: "rgba(255, 255, 255, 0.045)",
  },
  itemPressed: {
    opacity: 0.78,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarLabel: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "500",
    color: SystemColors.secondaryLabel,
    fontFamily: AppFonts.displaySans,
  },
  railLabel: {
    fontSize: 10,
    fontWeight: "500",
    color: SystemColors.secondaryLabel,
    textAlign: "center",
  },
  createBtn: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Palette.accentMint,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  createBtnCompact: {
    width: 48,
    height: 48,
    borderRadius: 16,
    paddingVertical: 0,
    paddingHorizontal: 0,
    marginTop: 12,
  },
  createBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#09090B",
    fontFamily: AppFonts.displaySans,
  },
  footerSection: {
    gap: 4,
    paddingTop: 6,
  },
  footerCompact: {
    alignItems: "center",
  },
  divider: {
    width: "100%",
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    marginBottom: 8,
  },
  signOutBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: alphaColor(SystemColors.red, 0.1),
  },
  signOutBtnCompact: {
    width: 44,
    height: 44,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: "center",
  },
  signOutText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SystemColors.red,
  },
});
