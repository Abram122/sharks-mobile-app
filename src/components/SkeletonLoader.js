import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';

export function SkeletonBox({ width = '100%', height = 20, borderRadius = radius.md, style }) {
  const { THEME } = useTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.25,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: THEME.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ style }) {
  const { THEME } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: THEME.surface, borderColor: THEME.border }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <SkeletonBox width={120} height={18} />
        <SkeletonBox width={60} height={16} />
      </View>
      <SkeletonBox width="80%" height={14} style={{ marginBottom: 8 }} />
      <SkeletonBox width="60%" height={14} style={{ marginBottom: 16 }} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <SkeletonBox width={80} height={28} borderRadius={14} />
        <SkeletonBox width={80} height={28} borderRadius={14} />
      </View>
    </View>
  );
}

export function SkeletonStatCard() {
  const { THEME } = useTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
      <SkeletonBox width={40} height={24} style={{ marginBottom: 6 }} />
      <SkeletonBox width={60} height={12} />
    </View>
  );
}

export function SkeletonList({ count = 3 }) {
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xs }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

export default SkeletonCard;

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  statCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    minWidth: 80,
    alignItems: 'center',
  },
});
