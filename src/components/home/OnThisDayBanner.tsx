import React, { useMemo } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { AppFonts, Layout, Palette, SystemColors, alphaColor } from "@/constants/theme";
import type { WallItem } from "@/types/memoryWall";

interface OnThisDayBannerProps {
  items: WallItem[];
  onPressMemory: (id: string) => void;
}

/**
 * Quietly resurfaces a memory saved on this day in a previous month/year.
 * Renders nothing if no memories exist yet, so empty accounts stay uncluttered.
 */
export default function OnThisDayBanner({ items, onPressMemory }: OnThisDayBannerProps) {
  const match = useMemo(() => {
    if (items.length === 0) return null;
    const now = new Date();
    const todayDay = now.getDate();
    const todayMonth = now.getMonth();

    // 1. Exact same month & day in a previous year
    const exactAnniversary = items.find((item) => {
      const d = new Date(item.createdAt);
      return (
        !Number.isNaN(d.getTime()) &&
        d.getDate() === todayDay &&
        d.getMonth() === todayMonth &&
        d.getFullYear() < now.getFullYear()
      );
    });

    if (exactAnniversary) {
      const years = now.getFullYear() - new Date(exactAnniversary.createdAt).getFullYear();
      return {
        item: exactAnniversary,
        label: years === 1 ? "ONE YEAR AGO TODAY" : `${years} YEARS AGO TODAY`,
      };
    }

    // 2. Fallback: oldest saved memory as a warm flashback
    if (items.length >= 2) {
      const sorted = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const oldest = sorted[0];
      const d = new Date(oldest.createdAt);
      const dateLabel = Number.isNaN(d.getTime())
        ? "LOOKING BACK"
        : `FROM ${d.toLocaleDateString(undefined, { month: "short", year: "numeric" }).toUpperCase()}`;
      return { item: oldest, label: dateLabel };
    }

    return null;
  }, [items]);

  if (!match) return null;

  const anyItem = match.item as any;
  const photo = anyItem.photoUri || anyItem.imageUri || undefined;
  const title =
    anyItem.title ||
    anyItem.lessonTitle ||
    (anyItem.quote ? String(anyItem.quote).slice(0, 64) : `Memory for ${match.item.mentorName}`);

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        activeOpacity={0.86}
        onPress={() => onPressMemory(match.item.id)}
        style={styles.touch}
        accessibilityRole="button"
        accessibilityLabel={`${match.label}: ${title}`}
      >
        <LinearGradient
          colors={["rgba(232,185,49,0.12)", "rgba(255,255,255,0.03)", "rgba(18,19,23,0.92)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.card}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <View style={styles.iconThumb}>
              <Ionicons name="time-outline" size={20} color="#E8B931" />
            </View>
          )}
          <View style={styles.copy}>
            <Text style={styles.eyebrow}>{match.label}</Text>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              Honouring {match.item.mentorName}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#E8B931" />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: Layout.margin,
    marginTop: 18,
  },
  touch: {
    borderRadius: 18,
    overflow: "hidden",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: alphaColor("#E8B931", 0.24),
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  iconThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: alphaColor("#E8B931", 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
    color: "#E8B931",
  },
  title: {
    fontSize: 14,
    fontWeight: "700",
    color: SystemColors.label,
    fontFamily: AppFonts.displaySans,
  },
  sub: {
    fontSize: 12,
    color: Palette.textSecondary,
  },
});
