import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  Easing,
  Dimensions,
} from 'react-native';

const { width, height } = Dimensions.get('window');

/**
 * Premium Modern Loading Screen
 * Features:
 * - Ambient floating glow spheres with subtle float animations
 * - Breathing pulse effect on the logo glass container
 * - Smooth infinite animated shimmer progress line
 * - Dynamic status message and stylish version pill
 */
export default function PremiumLoadingScreen({
  title = 'SHARKS SYSTEM',
  subtitle = 'جاري تهيئة النظام والمزامنة الذكية...',
  version = 'v3.1.3'
}) {
  // Animation refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.4)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const floatAnim1 = useRef(new Animated.Value(0)).current;
  const floatAnim2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1. Logo breathing pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 2. Ambient glow intensity
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 0.85,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.35,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 3. Shimmer Progress Loop
    Animated.loop(
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
        useNativeDriver: true,
      })
    ).start();

    // 4. Background Sphere Floating
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim1, {
          toValue: 20,
          duration: 3000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim1, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim2, {
          toValue: -25,
          duration: 3500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim2, {
          toValue: 0,
          duration: 3500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const progressTranslateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 180],
  });

  return (
    <View style={styles.container}>
      {/* Dynamic Ambient Background Elements */}
      <Animated.View
        style={[
          styles.glowOrb1,
          {
            opacity: glowAnim,
            transform: [{ translateY: floatAnim1 }, { scale: pulseAnim }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.glowOrb2,
          {
            opacity: glowAnim,
            transform: [{ translateY: floatAnim2 }],
          },
        ]}
      />
      <View style={styles.radialRing1} />
      <View style={styles.radialRing2} />

      {/* Main Glass Card Content */}
      <View style={styles.centerContent}>
        {/* Animated Breathing Logo */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={styles.logoGlassGlow} />
          <View style={styles.logoGlass}>
            <Image
              source={require('../../assets/logo_white.png')}
              style={styles.logoImage}
            />
          </View>
        </Animated.View>

        {/* Brand Titles */}
        <Text style={styles.brandTitle}>{title}</Text>
        <Text style={styles.portalTag}>PORTAL MANAGEMENT SYSTEM</Text>

        {/* Dynamic Status Text */}
        <Text style={styles.subtitle}>{subtitle}</Text>

        {/* Premium Shimmer Progress Bar */}
        <View style={styles.progressBarWrapper}>
          <Animated.View
            style={[
              styles.progressBarShimmer,
              {
                transform: [{ translateX: progressTranslateX }],
              },
            ]}
          />
        </View>
      </View>

      {/* Version Tag */}
      <View style={styles.footerBadge}>
        <View style={styles.greenPulseDot} />
        <Text style={styles.footerBadgeText}>{version} · Secured & Encrypted</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#051937',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  glowOrb1: {
    position: 'absolute',
    top: height * 0.12,
    right: -width * 0.2,
    width: width * 0.85,
    height: width * 0.85,
    borderRadius: (width * 0.85) / 2,
    backgroundColor: '#008793',
  },
  glowOrb2: {
    position: 'absolute',
    bottom: height * 0.1,
    left: -width * 0.25,
    width: width * 0.9,
    height: width * 0.9,
    borderRadius: (width * 0.9) / 2,
    backgroundColor: '#004d7a',
  },
  radialRing1: {
    position: 'absolute',
    width: width * 1.3,
    height: width * 1.3,
    borderRadius: (width * 1.3) / 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  radialRing2: {
    position: 'absolute',
    width: width * 1.7,
    height: width * 1.7,
    borderRadius: (width * 1.7) / 2,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.03)',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    zIndex: 10,
  },
  logoContainer: {
    width: 120,
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    position: 'relative',
  },
  logoGlassGlow: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 32,
    backgroundColor: '#00E5FF',
    opacity: 0.25,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 28,
    elevation: 20,
  },
  logoGlass: {
    width: 104,
    height: 104,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 14,
  },
  logoImage: {
    width: 68,
    height: 68,
    resizeMode: 'contain',
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 2,
    marginBottom: 4,
    textAlign: 'center',
  },
  portalTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#00E5FF',
    letterSpacing: 2.2,
    marginBottom: 20,
    textAlign: 'center',
    opacity: 0.9,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.75)',
    textAlign: 'center',
    marginBottom: 26,
    lineHeight: 20,
  },
  progressBarWrapper: {
    width: 180,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    position: 'relative',
  },
  progressBarShimmer: {
    width: 80,
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#00E5FF',
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  footerBadge: {
    position: 'absolute',
    bottom: 38,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  greenPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 8,
  },
  footerBadgeText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
