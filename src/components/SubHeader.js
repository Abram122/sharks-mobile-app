import { memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '../context/ThemeContext';
import DrawerMenu from './DrawerMenu';
import { ChevronLeft } from 'lucide-react-native';
import { radius, typography, shadows, spacing } from '../theme/tokens';

function SubHeader({
  title,
  subtitle,
  icon: Icon,
  onBack,
  showDrawer = true,
  rightElement = null,
}) {
  const { THEME } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const paddingTop = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 20);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: THEME.surface,
          borderBottomColor: THEME.border,
          paddingTop,
        },
      ]}
    >
      <View style={styles.headerRow}>
        {/* Left / Title section */}
        <View style={styles.titleContainer}>
          {Icon && (
            <View style={[styles.iconBox, { backgroundColor: THEME.primary + '18' }]}>
              <Icon size={20} color={THEME.primary} />
            </View>
          )}
          <View style={styles.textWrap}>
            <Text style={[styles.titleText, { color: THEME.text }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitleText, { color: THEME.textMuted }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Right action buttons */}
        <View style={styles.actionsContainer}>
          {rightElement}
          {showDrawer && <DrawerMenu />}
          <TouchableOpacity
            onPress={handleBack}
            style={[styles.backBtn, { backgroundColor: THEME.bg, borderColor: THEME.border }]}
            activeOpacity={0.7}
          >
            <ChevronLeft size={20} color={THEME.text} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

export default memo(SubHeader);

const styles = StyleSheet.create({
  container: {
    paddingBottom: 12,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  titleText: {
    fontSize: typography.lg,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  subtitleText: {
    fontSize: typography.xs,
    fontWeight: '600',
    marginTop: 2,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
});
