import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Image, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/context/ThemeContext';
import { rf, rs } from '../src/theme/responsive';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff, CheckSquare, Square, User, X, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';

const SAVED_ACCOUNTS_KEY = 'sharks_saved_accounts';

export default function LoginScreen() {
  const { login, isKioskMode } = useAuth();
  const router = useRouter();
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    loadSavedAccounts();
  }, []);

  const loadSavedAccounts = async () => {
    try {
      const raw = await AsyncStorage.getItem(SAVED_ACCOUNTS_KEY);
      if (raw) {
        const accounts = JSON.parse(raw);
        setSavedAccounts(accounts);
        if (accounts.length > 0) {
          // Pre-fill the most recently used account
          setEmail(accounts[0].email || '');
          setPassword(accounts[0].password || '');
          setRememberMe(true);
        }
      }
    } catch (e) {
      console.warn('Failed to load saved accounts', e);
    }
  };

  const handleSelectAccount = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
  };

  const handleRemoveSavedAccount = async (emailToRemove) => {
    try {
      const updated = savedAccounts.filter(a => a.email !== emailToRemove);
      setSavedAccounts(updated);
      await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
      if (email === emailToRemove) {
        setEmail('');
        setPassword('');
      }
    } catch (e) {
      console.warn('Failed to remove saved account', e);
    }
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();
    if (!trimmedEmail || !trimmedPassword) {
      Alert.alert('خطأ', 'يرجى إدخال البريد الإلكتروني وكلمة المرور');
      return;
    }
    setLoading(true);
    try {
      await login(trimmedEmail, trimmedPassword);

      // Save credentials if Remember Me is checked
      if (rememberMe) {
        const existing = savedAccounts.filter(a => a.email.toLowerCase() !== trimmedEmail.toLowerCase());
        const updated = [
          { email: trimmedEmail, password: trimmedPassword, lastUsed: new Date().toISOString() },
          ...existing
        ].slice(0, 5); // Keep up to 5 saved accounts
        setSavedAccounts(updated);
        await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
      } else {
        const updated = savedAccounts.filter(a => a.email.toLowerCase() !== trimmedEmail.toLowerCase());
        setSavedAccounts(updated);
        await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
      }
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

          {/* Saved Accounts Quick Selection */}
          {savedAccounts.length > 0 && (
            <View style={styles.savedAccountsContainer}>
              <Text style={styles.savedAccountsLabel}>الحسابات المحفوظة:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.savedAccountsList}>
                {savedAccounts.map((acc) => {
                  const isSelected = email.toLowerCase() === acc.email.toLowerCase();
                  return (
                    <View
                      key={acc.email}
                      style={[
                        styles.savedAccountChip,
                        isSelected && styles.savedAccountChipActive,
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => handleSelectAccount(acc)}
                        style={styles.savedAccountChipBtn}
                        activeOpacity={0.7}
                      >
                        <User size={13} color={isSelected ? '#fff' : 'rgba(255,255,255,0.7)'} />
                        <Text
                          style={[
                            styles.savedAccountChipText,
                            isSelected && styles.savedAccountChipTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {acc.email}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleRemoveSavedAccount(acc.email)}
                        style={styles.removeSavedAccountBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <X size={12} color="rgba(255,255,255,0.5)" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}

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

          {/* Remember Me Checkbox */}
          <TouchableOpacity
            onPress={() => setRememberMe(v => !v)}
            style={styles.rememberMeRow}
            activeOpacity={0.8}
          >
            <Text style={styles.rememberMeText}>حفظ الحساب وتذكر البيانات</Text>
            {rememberMe ? (
              <CheckSquare size={18} color={THEME.brandAccent || '#3B82F6'} />
            ) : (
              <Square size={18} color="rgba(255, 255, 255, 0.4)" />
            )}
          </TouchableOpacity>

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

          {isKioskMode && (
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                marginTop: 12,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.12)'
              }}
              onPress={async () => {
                setLoading(true);
                try {
                  const { authService } = require('../src/services/authService');
                  const payload = await authService.exchangeDeviceToken();
                  if (payload?.admin || payload?.token) {
                    router.replace('/(tabs)');
                  }
                } catch (err) {
                  Alert.alert('خطأ', err.message || 'تعذر الدخول التلقائي لوضع الكشك');
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
              activeOpacity={0.8}
            >
              <ShieldCheck size={18} color="#10b981" />
              <Text style={{ color: '#10b981', fontWeight: '800', fontSize: 13 }}>
                الدخول السريع بوضع الكشك (دائم)
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.footer}>Sharks Group System v4.0 • Secured</Text>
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
  rememberMeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rs(8),
    marginBottom: rs(20),
  },
  rememberMeText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: rf(12),
    fontWeight: '700',
  },
  savedAccountsContainer: {
    marginBottom: rs(18),
  },
  savedAccountsLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: rf(11),
    fontWeight: '700',
    textAlign: 'right',
    marginBottom: rs(8),
  },
  savedAccountsList: {
    gap: rs(8),
    flexDirection: 'row-reverse',
  },
  savedAccountChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: rs(20),
    paddingHorizontal: rs(10),
    paddingVertical: rs(6),
    gap: rs(6),
  },
  savedAccountChipActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  savedAccountChipBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: rs(6),
  },
  savedAccountChipText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: rf(11),
    fontWeight: '700',
  },
  savedAccountChipTextActive: {
    color: '#FFF',
    fontWeight: '800',
  },
  removeSavedAccountBtn: {
    padding: rs(2),
    marginLeft: rs(2),
  },
  loginBtn: {
    borderRadius: rs(12),
    height: rs(52),
    justifyContent: 'center',
    alignItems: 'center', 
    marginTop: rs(4),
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
