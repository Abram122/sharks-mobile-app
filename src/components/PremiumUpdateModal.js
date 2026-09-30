import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Animated,
  TouchableOpacity,
  Easing,
  Dimensions,
} from 'react-native';
import { DownloadCloud, Sparkles, RefreshCw, CheckCircle2 } from 'lucide-react-native';

const { width } = Dimensions.get('window');

/**
 * Premium Modern Update Download Modal
 * Displays an elegant progress modal whenever an OTA update is being downloaded or ready.
 *
 * Props:
 *   visible       — boolean
 *   progress      — float (0 to 1) or null if indeterminate
 *   statusText    — string (e.g. 'جاري تحميل التحديث الجديد...')
 *   isDownloaded  — boolean (true when download is complete, waiting for reload)
 *   onReload      — callback to trigger reload
 *   version       — current runtime / app version string
 */
export default function PremiumUpdateModal({
  visible = false,
  progress = null,
  statusText = 'جاري تنزيل أحدث نسخة من التحديث...',
  isDownloaded = false,
  onReload = () => {},
  version = '3.1.1'
}) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const progressWidthAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // 1. Icon pulsing
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // 2. Bouncing download indicator
      Animated.loop(
        Animated.sequence([
          Animated.timing(bounceAnim, {
            toValue: 6,
            duration: 700,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(bounceAnim, {
            toValue: 0,
            duration: 700,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // 3. Subtle rotation for refresh
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [visible]);

  useEffect(() => {
    if (progress !== null) {
      Animated.timing(progressWidthAnim, {
        toValue: Math.min(1, Math.max(0, progress)),
        duration: 300,
        easing: Easing.out(Easing.ease),
        useNativeDriver: false,
      }).start();
    } else {
      // Indeterminate mode: animate back and forth
      Animated.loop(
        Animated.sequence([
          Animated.timing(progressWidthAnim, {
            toValue: 0.85,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
          Animated.timing(progressWidthAnim, {
            toValue: 0.25,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
        ])
      ).start();
    }
  }, [progress]);

  if (!visible) return null;

  const displayPercent = progress !== null ? Math.round(progress * 100) : null;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        {/* Ambient background glow */}
        <View style={styles.glowBackdrop} />

        {/* Modal Card */}
        <View style={styles.card}>
          {/* Top release pill */}
          <View style={styles.topPill}>
            <Sparkles size={13} color="#00E5FF" />
            <Text style={styles.topPillText}>تحديث نظام جديد متوفر</Text>
            <View style={styles.versionTag}>
              <Text style={styles.versionTagText}>v{version}</Text>
            </View>
          </View>

          {/* Animated Download Icon Header */}
          <Animated.View
            style={[
              styles.iconWrapper,
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <View style={styles.iconGlow} />
            <View style={styles.iconCircle}>
              {isDownloaded ? (
                <CheckCircle2 size={36} color="#10B981" />
              ) : (
                <Animated.View style={{ transform: [{ translateY: bounceAnim }] }}>
                  <DownloadCloud size={36} color="#00E5FF" />
                </Animated.View>
              )}
            </View>
          </Animated.View>

          {/* Title & Status */}
          <Text style={styles.modalTitle}>
            {isDownloaded ? 'اكتمل تنزيل التحديث!' : 'جاري تحديث التطبيق'}
          </Text>
          <Text style={styles.modalSubtitle}>{statusText}</Text>

          {/* Progress Bar Container */}
          <View style={styles.progressSection}>
            <View style={styles.progressBarBackground}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: progressWidthAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                    backgroundColor: isDownloaded ? '#10B981' : '#00E5FF',
                  },
                ]}
              />
            </View>

            {/* Percentage & Info Row */}
            <View style={styles.progressInfoRow}>
              <Text style={styles.progressInfoText}>
                {isDownloaded ? '100% جاهز للتطبيق' : 'تحديث هوائي فوري (OTA)'}
              </Text>
              {displayPercent !== null && (
                <Text style={styles.percentText}>{displayPercent}%</Text>
              )}
            </View>
          </View>

          {/* Bottom Reload / Restart Action Button */}
          {isDownloaded ? (
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={onReload}
              activeOpacity={0.85}
            >
              <RefreshCw size={18} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.actionBtnText}>إعادة التشغيل الآن لتطبيق التحديث</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.downloadingFooter}>
              <Text style={styles.downloadingFooterText}>
                يرجى عدم إغلاق التطبيق أثناء اكتمال التنزيل
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 12, 28, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    zIndex: 9999,
  },
  glowBackdrop: {
    position: 'absolute',
    width: width * 0.9,
    height: width * 0.9,
    borderRadius: (width * 0.9) / 2,
    backgroundColor: '#008793',
    opacity: 0.15,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#0b2347',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 229, 255, 0.25)',
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.5,
    shadowRadius: 28,
    elevation: 24,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 229, 255, 0.1)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.2)',
    marginBottom: 20,
    gap: 6,
  },
  topPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00E5FF',
  },
  versionTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  versionTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
  },
  iconWrapper: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
    position: 'relative',
  },
  iconGlow: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#00E5FF',
    opacity: 0.25,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 6,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  progressSection: {
    width: '100%',
    marginBottom: 20,
  },
  progressBarBackground: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressInfoText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  percentText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#00E5FF',
  },
  actionBtn: {
    width: '100%',
    backgroundColor: '#008793',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#008793',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
  },
  downloadingFooter: {
    paddingVertical: 4,
  },
  downloadingFooterText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.45)',
    fontWeight: '600',
    textAlign: 'center',
  },
});
