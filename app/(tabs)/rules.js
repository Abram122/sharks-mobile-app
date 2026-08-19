import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { 
  View, Text, ScrollView, StyleSheet, ActivityIndicator, 
  RefreshControl, TouchableOpacity, useWindowDimensions, Platform 
} from 'react-native';
import { rulesService } from '../../src/services/services';
import smartCache from '../../src/services/smartCache';
import { radius, typography, shadows, spacing } from '../../src/theme/tokens';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuth } from '../../src/context/AuthContext';
import {
  BookOpen, ChevronDown, ChevronUp, RefreshCw, BadgeAlert, Shield
} from 'lucide-react-native';
import AppHeader from '../../src/components/AppHeader';

const stripHtml = (html) => {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim()
    .replace(/\n{3,}/g, '\n\n');
};

const getArabicText = (field, fallback = '—') => {
  if (!field) return fallback;
  if (typeof field === 'string') return field;
  return field.ar || field.en || fallback;
};

// ─── Memoized Rule Card Component ─────────────────────────────────────────────
const RuleCard = memo(function RuleCard({ rule, index, accentColor, isExpanded, onToggle, styles }) {
  const titleText = getArabicText(rule.title, 'قاعدة');
  const rawContent = getArabicText(rule.content || rule.description || rule.rule || '');
  const cleanContent = stripHtml(rawContent) || '—';
  const showReadMore = cleanContent.length > 120;

  return (
    <View style={[styles.card, { borderTopColor: accentColor }]}>
      {/* Card Header */}
      <View style={styles.cardHeader}>
        <View style={[styles.numBadge, { backgroundColor: accentColor }]}>
          <Text style={styles.numText}>{index + 1}</Text>
        </View>
        <Text style={styles.cardTitle}>{titleText}</Text>
      </View>

      {/* Separator line */}
      <View style={styles.cardSeparator} />

      {/* Card Content Area */}
      <View style={styles.cardContentContainer}>
        <View style={styles.cardBodyContainer}>
          <Text 
            style={styles.cardBody} 
            numberOfLines={isExpanded ? undefined : 3}
          >
            {cleanContent}
          </Text>
          {!isExpanded && showReadMore && (
            <View style={styles.gradientOverlay} />
          )}
        </View>

        {showReadMore && (
          <View style={styles.expandButtonContainer}>
            <TouchableOpacity 
              style={[styles.expandButton, { borderColor: accentColor }]} 
              onPress={() => onToggle(rule._id)}
            >
              {isExpanded ? (
                <>
                  <ChevronUp size={14} color={accentColor} />
                  <Text style={[styles.expandButtonText, { color: accentColor }]}>إخفاء</Text>
                </>
              ) : (
                <>
                  <ChevronDown size={14} color={accentColor} />
                  <Text style={[styles.expandButtonText, { color: accentColor }]}>اقرأ المزيد</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
});

export default function RulesScreen() {
  const { THEME } = useTheme();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  
  const isDesktop = width > 768;
  const styles = useMemo(() => createStyles(THEME, isDesktop), [THEME, isDesktop]);

  const role = user?.role || user?.admin?.role || 'photographer';
  
  // Instant initial sync check from smartCache
  const initialCached = useMemo(() => {
    const cached = smartCache.getSync(`rules_${role}`);
    return Array.isArray(cached) ? cached : (cached?.data || []);
  }, [role]);

  const [rules, setRules] = useState(initialCached);
  const [loading, setLoading] = useState(initialCached.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedRules, setExpandedRules] = useState({});

  const fetchRules = useCallback(async (isRefresh = false) => {
    try {
      const res = await rulesService.getAll(role, { forceRefresh: isRefresh });
      const rulesData = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      if (Array.isArray(rulesData) && rulesData.length > 0) {
        setRules(rulesData);
      }
    } catch (err) {
      console.warn('[Rules] Error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role]);

  useEffect(() => { 
    fetchRules(); 
  }, [fetchRules]);

  const onRefresh = useCallback(async () => { 
    setRefreshing(true); 
    await fetchRules(true); 
  }, [fetchRules]);

  const toggleExpand = useCallback((id) => {
    setExpandedRules(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  }, []);

  // Split general and role specific rules
  const generalRules = useMemo(() => rules.filter(r => r.type === 'general'), [rules]);
  const roleRules = useMemo(() => rules.filter(r => r.type === 'role-specific'), [rules]);

  if (loading && rules.length === 0) {
    return <View style={styles.center}><ActivityIndicator size="large" color={THEME.primary} /></View>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <AppHeader title="قواعد الأنظمة" subtitle="سياسات وقوانين الشركة" />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >

        {/* 1. Header Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerCircle1} />
          <View style={styles.bannerCircle2} />

          <View style={styles.bannerContent}>
            <View style={styles.bannerIconBg}>
              <BookOpen color="#fff" size={28} />
            </View>
            <View style={styles.bannerTextContainer}>
              <Text style={styles.bannerTitle}>قواعد وأنظمة الشركة</Text>
              <Text style={styles.bannerSubtitle}>يرجى قراءة واتباع جميع سياسات الشركة</Text>
            </View>
          </View>
        </View>

        {/* Refresh Indicator for wider screens */}
        {isDesktop && (
          <View style={styles.desktopActions}>
            <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh}>
              <RefreshCw color={THEME.text} size={18} style={{ marginRight: 6 }} />
              <Text style={[styles.refreshBtnText, { color: THEME.text }]}>تحديث القواعد</Text>
            </TouchableOpacity>
          </View>
        )}

        {rules.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <BadgeAlert color={THEME.primary} size={36} />
            </View>
            <Text style={styles.emptyText}>لا توجد قواعد مضافة</Text>
          </View>
        ) : (
          <View style={styles.layoutColumns}>
            
            {/* COLUMN 1: General Rules */}
            <View style={styles.column}>
              <View style={styles.columnHeader}>
                <View style={[styles.columnHeaderIconBg, { backgroundColor: '#3B82F620' }]}>
                  <BookOpen color="#3B82F6" size={20} />
                </View>
                <View style={styles.columnHeaderTexts}>
                  <Text style={styles.columnTitle}>القواعد العامة</Text>
                  <Text style={styles.columnSubtitle}>القواعد التي تنطبق على جميع الموظفين</Text>
                </View>
              </View>

              <View style={styles.cardsList}>
                {generalRules.length > 0 ? (
                  generalRules.map((rule, index) => (
                    <RuleCard 
                      key={rule._id || index} 
                      rule={rule} 
                      index={index} 
                      accentColor="#3B82F6" 
                      isExpanded={!!expandedRules[rule._id]}
                      onToggle={toggleExpand}
                      styles={styles}
                    />
                  ))
                ) : (
                  <View style={styles.noRulesInCol}>
                    <Text style={styles.noRulesInColText}>لا توجد قواعد عامة</Text>
                  </View>
                )}
              </View>
            </View>

            {/* COLUMN 2: Role Specific Rules */}
            <View style={styles.column}>
              <View style={styles.columnHeader}>
                <View style={[styles.columnHeaderIconBg, { backgroundColor: '#8B5CF620' }]}>
                  <Shield color="#8B5CF6" size={20} />
                </View>
                <View style={styles.columnHeaderTexts}>
                  <Text style={styles.columnTitle}>القواعد الخاصة بالدور</Text>
                  <Text style={styles.columnSubtitle}>قواعد إضافية خاصة بدورك الوظيفي</Text>
                </View>
              </View>

              <View style={styles.cardsList}>
                {roleRules.length > 0 ? (
                  roleRules.map((rule, index) => (
                    <RuleCard 
                      key={rule._id || index} 
                      rule={rule} 
                      index={index} 
                      accentColor="#8B5CF6" 
                      isExpanded={!!expandedRules[rule._id]}
                      onToggle={toggleExpand}
                      styles={styles}
                    />
                  ))
                ) : (
                  <View style={styles.noRulesInCol}>
                    <Text style={styles.noRulesInColText}>لا توجد قواعد خاصة بالدور</Text>
                  </View>
                )}
              </View>
            </View>

          </View>
        )}

      </ScrollView>
    </View>
  );
}

const createStyles = (THEME, isDesktop) => StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: THEME.bg 
  },
  scrollContent: { 
    padding: spacing.md, 
    paddingBottom: 100 
  },
  center: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  
  banner: {
    borderRadius: 20,
    padding: 24,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.md,
    ...(Platform.OS === 'web' ? {
      backgroundImage: 'linear-gradient(135deg, #3B82F6 0%, #8B5CF6 100%)',
    } : {
      backgroundColor: '#6366F1',
    }),
  },
  bannerCircle1: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  bannerCircle2: {
    position: 'absolute',
    bottom: -50,
    left: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  bannerContent: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 16,
  },
  bannerIconBg: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerTextContainer: {
    alignItems: 'flex-end',
    flex: 1,
  },
  bannerTitle: {
    fontSize: typography.xl,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'right',
  },
  bannerSubtitle: {
    fontSize: typography.xs,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 4,
    textAlign: 'right',
  },

  desktopActions: {
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    ...shadows.sm,
  },
  refreshBtnText: {
    fontSize: typography.sm,
    fontWeight: '700',
  },

  layoutColumns: {
    flexDirection: isDesktop ? 'row-reverse' : 'column',
    gap: 20,
  },
  column: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    ...shadows.sm,
  },
  columnHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  columnHeaderIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  columnHeaderTexts: {
    flex: 1,
    alignItems: 'flex-end',
  },
  columnTitle: {
    fontSize: typography.base,
    fontWeight: '900',
    color: THEME.text,
  },
  columnSubtitle: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },

  cardsList: {
    gap: 16,
  },
  card: {
    backgroundColor: THEME.bg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    borderTopWidth: 3,
    overflow: 'hidden',
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: THEME.surface,
  },
  numBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  numText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  cardTitle: {
    flex: 1,
    fontSize: typography.sm,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'right',
  },
  cardSeparator: {
    height: 1,
    backgroundColor: THEME.border,
  },
  cardContentContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    backgroundColor: THEME.bg,
  },
  cardBodyContainer: {
    position: 'relative',
  },
  cardBody: {
    fontSize: typography.sm,
    color: THEME.textMuted,
    textAlign: 'right',
    lineHeight: 22,
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 24,
    ...(Platform.OS === 'web' ? {
      backgroundImage: `linear-gradient(to bottom, rgba(255, 255, 255, 0), ${THEME.bg})`,
    } : {
      backgroundColor: 'rgba(255, 255, 255, 0.4)',
    }),
  },
  expandButtonContainer: {
    alignItems: 'center',
    marginTop: 12,
  },
  expandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: 6,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  expandButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },

  noRulesInCol: {
    paddingVertical: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noRulesInColText: {
    fontSize: typography.sm,
    color: THEME.textMuted,
  },

  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    backgroundColor: THEME.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.border,
    marginTop: spacing.xl,
  },
  emptyIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: THEME.primary + '1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  emptyText: { 
    fontSize: typography.lg, 
    fontWeight: '700', 
    color: THEME.text 
  },
});
