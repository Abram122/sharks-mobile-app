import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/context/ThemeContext';
import { rf, rs } from '../src/theme/responsive';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff } from 'lucide-react-native';

export default function LoginScreen() {
  const { login } = useAuth();
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('خطأ', 'يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'فشل تسجيل الدخول. تحقق من بياناتك.';
      Alert.alert('فشل تسجيل الدخول', msg);
    } finally {
      setLoading(false);
    }
  };

  const isTablet = width >= 600;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: THEME.brandDark }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar hidden={true} style="light" />

      {/* Decorative Glow Spheres */}
      <View style={[styles.glowBlue, { backgroundColor: THEME.brandAccent }]} />
      <View style={[styles.glowPurple, { backgroundColor: THEME.brandPurple }]} />

      <ScrollView 
        contentContainerStyle={[styles.scroll, { paddingVertical: isTablet ? rs(60) : rs(40) }]} 
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image 
              source={require('../assets/logo_white.png')} 
              style={styles.logoImage} 
            />
          </View>
          <Text style={styles.title}>SHARKS</Text>
          <Text style={styles.subtitle}>PORTAL MANAGEMENT SYSTEM</Text>
        </View>

        {/* Glassmorphic Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>تسجيل الدخول</Text>

          <View style={styles.field}>
            <Text style={styles.label}>البريد الإلكتروني</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="أدخل البريد الإلكتروني"
                placeholderTextColor="rgba(255, 255, 255, 0.35)"
                keyboardType="email-address"
                autoCapitalize="none"
                textAlign="right"
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>كلمة المرور</Text>
            <View style={styles.inputWrapper}>
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}
                activeOpacity={0.7}
              >
                {showPassword ? (
                  <EyeOff size={20} color="rgba(255, 255, 255, 0.75)" />
                ) : (
                  <Eye size={20} color="rgba(255, 255, 255, 0.75)" />
                )}
              </TouchableOpacity>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="أدخل كلمة المرور"
                placeholderTextColor="rgba(255, 255, 255, 0.35)"
                secureTextEntry={!showPassword}
                textAlign="right"
              />
            </View>
          </View>

          <TouchableOpacity
            style={[styles.loginBtn, { backgroundColor: THEME.brandAccent, shadowColor: THEME.brandAccent }, loading && styles.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginBtnText}>دخول آمن</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>Sharks Group System v3.0 • Secured</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
    overflow: 'hidden',
  },
  glowBlue: {
    position: 'absolute',
    top: -rs(100),
    right: -rs(100),
    width: rs(320),
    height: rs(320),
    borderRadius: rs(160),
    backgroundColor: '#3B82F6',
    opacity: 0.12,
  },
  glowPurple: {
    position: 'absolute',
    bottom: -rs(100),
    left: -rs(100),
    width: rs(280),
    height: rs(280),
    borderRadius: rs(140),
    backgroundColor: '#8B5CF6',
    opacity: 0.10,
  },
  scroll: { 
    flexGrow: 1, 
    justifyContent: 'center', 
    paddingHorizontal: rs(24),
  },
  header: { 
    alignItems: 'center', 
    marginBottom: rs(36), 
    width: '100%', 
    maxWidth: 440, 
    alignSelf: 'center',
  },
  logoContainer: {
    width: rs(96), 
    height: rs(96), 
    borderRadius: rs(48),
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center', 
    alignItems: 'center',
    marginBottom: rs(16),
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 5,
  },
  logoImage: {
    width: rs(60),
    height: rs(60),
    resizeMode: 'contain',
  },
  title: { 
    fontSize: rf(24), 
    fontWeight: '900', 
    textAlign: 'center', 
    color: '#FFF',
    letterSpacing: 2.5,
  },
  subtitle: { 
    fontSize: rf(11), 
    marginTop: rs(4), 
    textAlign: 'center', 
    color: 'rgba(255, 255, 255, 0.4)',
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  card: {
    borderRadius: rs(20),
    padding: rs(24),
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
  },
  cardTitle: {
    fontSize: rf(18), 
    fontWeight: '800',
    textAlign: 'center',
    color: '#FFF',
    marginBottom: rs(24),
    letterSpacing: 0.5,
  },
  field: { 
    marginBottom: rs(20),
  },
  label: { 
    fontSize: rf(12), 
    fontWeight: '700', 
    marginBottom: rs(8), 
    textAlign: 'right',
    color: 'rgba(255, 255, 255, 0.55)',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: rs(12),
    height: rs(50),
    paddingHorizontal: rs(16),
  },
  input: {
    flex: 1,
    color: '#FFF',
    fontSize: rf(14),
    height: '100%',
    textAlign: 'right',
    fontWeight: '600',
  },
  eyeBtn: { 
    height: '100%', 
    justifyContent: 'center',
    paddingRight: rs(8),
  },
  eyeIcon: { 
    fontSize: rf(18),
  },
  loginBtn: {
    borderRadius: rs(12),
    height: rs(52),
    justifyContent: 'center',
    alignItems: 'center', 
    marginTop: rs(12),
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  loginBtnDisabled: { 
    opacity: 0.5,
  },
  loginBtnText: { 
    color: '#fff', 
    fontSize: rf(14), 
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  footer: { 
    textAlign: 'center', 
    marginTop: rs(36), 
    fontSize: rf(10), 
    color: 'rgba(255, 255, 255, 0.25)',
    fontWeight: '600',
    letterSpacing: 0.5,
    width: '100%', 
    maxWidth: 440, 
    alignSelf: 'center',
  },
});
