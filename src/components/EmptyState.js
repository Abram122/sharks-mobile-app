import React, { memo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { radius, typography, spacing } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';

function EmptyState({
  icon: Icon,
  title = 'لا توجد بيانات حالياً',
  subtitle,
  actionLabel,
  onAction,
  containerStyle,
}) {
  const { THEME } = useTheme();

  return (
    <View style={[styles.container, containerStyle]}>
      {Icon && (
        <View style={[styles.iconWrapper, { backgroundColor: THEME.primary + '14' }]}>
          <Icon size={32} color={THEME.primary} />
        </View>
      )}
      <Text style={[styles.title, { color: THEME.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: THEME.textMuted }]}>{subtitle}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: THEME.primary }]}
          onPress={onAction}
          activeOpacity={0.8}
        >
          <Text style={styles.actionBtnText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing['3xl'],
    gap: spacing.sm,
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: typography.base,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.xs,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  actionBtn: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: typography.sm,
  },
});

export default memo(EmptyState);
