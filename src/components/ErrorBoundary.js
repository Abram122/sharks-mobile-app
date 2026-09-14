import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Platform } from 'react-native';
import { AlertTriangle, RefreshCw } from 'lucide-react-native';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.warn('[ErrorBoundary] Caught render error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onRetry === 'function') {
      this.props.onRetry();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const THEME = this.props.THEME || {
        background: '#F1F5F9',
        surface: '#FFFFFF',
        text: '#0F172A',
        textMuted: '#64748B',
        primary: '#3B82F6',
        danger: '#EF4444',
        border: '#E2E8F0',
      };

      return (
        <View style={[styles.container, { backgroundColor: THEME.background }]}>
          <View style={[styles.card, { backgroundColor: THEME.surface, borderColor: THEME.border }]}>
            <View style={[styles.iconWrap, { backgroundColor: (THEME.danger || '#ef4444') + '1a' }]}>
              <AlertTriangle size={32} color={THEME.danger || '#ef4444'} />
            </View>

            <Text style={[styles.title, { color: THEME.text }]}>
              {this.props.title || 'حدث خطأ غير متوقع في العرض'}
            </Text>

            <Text style={[styles.message, { color: THEME.textMuted }]}>
              {this.props.subtitle || 'نعتذر عن هذا الخطأ، يمكنك محاولة إعادة التحميل الآن.'}
            </Text>

            {__DEV__ && this.state.error?.message ? (
              <ScrollView style={styles.debugBox}>
                <Text style={styles.debugText}>{String(this.state.error.message)}</Text>
              </ScrollView>
            ) : null}

            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: THEME.primary }]}
              onPress={this.handleRetry}
              activeOpacity={0.8}
            >
              <RefreshCw size={18} color="#fff" />
              <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  debugBox: {
    maxHeight: 90,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.04)',
    borderRadius: 8,
    padding: 8,
    marginBottom: 16,
  },
  debugText: {
    fontSize: 11,
    color: '#ef4444',
    fontFamily: Platform?.OS === 'ios' ? 'Courier' : 'monospace',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
