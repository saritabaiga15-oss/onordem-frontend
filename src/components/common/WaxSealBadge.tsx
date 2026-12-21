import React, { useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { alphaColor } from "@/constants/theme";

interface WaxSealBadgeProps {
  label?: string;
  onToggle?: (sealed: boolean) => void;
}

/**
 * Interactive golden wax-seal badge with a tactile stamp animation.
 */
export default function WaxSealBadge({ label = "Seal Letter", onToggle }: WaxSealBadgeProps) {
  const [sealed, setSealed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    const next = !sealed;
    setSealed(next);
    onToggle?.(next);
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.84, duration: 90, useNativeDriver: false }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: false }),
    ]).start();
  };

  return (
    <Pressable onPress={handlePress} accessibilityRole="button" accessibilityLabel={label}>
      <Animated.View style={[styles.wrap, { transform: [{ scale }] }]}>
        <LinearGradient
          colors={sealed ? ["#F2C94C", "#C9921A"] : ["rgba(232,185,49,0.18)", "rgba(232,185,49,0.08)"]}
          style={[styles.seal, sealed && styles.sealActive]}
        >
          <Ionicons
            name={sealed ? "lock-closed" : "heart"}
            size={18}
            color={sealed ? "#111113" : "#E8B931"}
          />
        </LinearGradient>
        <View>
          <Text style={[styles.label, sealed && styles.labelActive]}>
            {sealed ? "Letter Sealed" : label}
          </Text>
          <Text style={styles.hint}>{sealed ? "Tap to unseal" : "Tap to stamp seal"}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: alphaColor("#E8B931", 0.28),
    backgroundColor: "rgba(232,185,49,0.06)",
    alignSelf: "flex-start",
  },
  seal: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  sealActive: {
    boxShadow: "0px 0px 14px rgba(232, 185, 49, 0.4)",
  },
  label: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#E8B931",
  },
  labelActive: {
    color: "#F6D97A",
  },
  hint: {
    fontSize: 10.5,
    color: "rgba(235,235,245,0.6)",
  },
});
