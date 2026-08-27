import { StyleSheet } from 'react-native';
import { rs, rf } from './responsive';

const styleSheetCache = new Map();

export const getCachedTicketStyles = (THEME, screenWidth = 390) => {
  const isTablet = screenWidth >= 600 ? 't' : 'm';
  const key = `${THEME.bg}_${THEME.primary}_${THEME.surface}_${isTablet}`;
  let s = styleSheetCache.get(key);
  if (!s) {
    s = createTicketStyles(THEME, screenWidth);
    styleSheetCache.set(key, s);
  }
  return s;
};

export const createTicketStyles = (THEME, screenWidth = 390) => {
  const isTablet = screenWidth >= 600;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.bg },
    scrollContent: { padding: rs(16), paddingBottom: rs(60) },

    headerContainer: { paddingHorizontal: rs(16), paddingVertical: rs(12), borderBottomWidth: 1, borderBottomColor: THEME.border, backgroundColor: THEME.surface },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitleContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerTitle: { fontSize: isTablet ? rf(20) : rf(18), fontWeight: '900', color: THEME.text },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerSubtitle: { fontSize: rf(12), color: THEME.textMuted, fontWeight: '500', marginTop: rs(4) },
    backBtn: {
      width: rs(36), height: rs(36), borderRadius: rs(8),
      backgroundColor: THEME.surface,
      borderWidth: 1, borderColor: THEME.border,
      justifyContent: 'center', alignItems: 'center',
    },
    stepPill: {
      flexDirection: 'row', alignItems: 'center', gap: rs(6),
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      borderWidth: 1, borderColor: 'rgba(59, 130, 246, 0.2)',
      paddingHorizontal: rs(12), paddingVertical: rs(6),
      borderRadius: rs(20),
      alignSelf: 'flex-start',
    },
    stepPillText: { color: THEME.primary, fontSize: rf(10), fontWeight: '700' },

    block: {
      backgroundColor: THEME.surface,
      borderRadius: rs(12),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(16),
      marginBottom: rs(16),
    },
    gridRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', width: '100%' },
    gridCol: {},

    label: {
      fontSize: isTablet ? rf(12) : rf(10), fontWeight: '800',
      color: THEME.textMuted,
      textTransform: 'uppercase',
      marginBottom: rs(6),
      textAlign: 'left',
    },

    inputContainer: {
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      height: isTablet ? rs(52) : rs(46),
      justifyContent: 'center',
      overflow: 'hidden',
    },
    inputContainerError: {
      borderColor: THEME.danger || '#EF4444',
      borderWidth: 1.5,
      backgroundColor: (THEME.danger || '#EF4444') + '08',
    },
    errorText: {
      color: THEME.danger || '#EF4444',
      fontSize: isTablet ? rf(12) : rf(11),
      fontWeight: '600',
      marginTop: rs(4),
      textAlign: 'left',
    },
    input: {
      flex: 1,
      height: '100%',
      paddingVertical: 0,
      color: THEME.text,
      fontSize: isTablet ? rf(15) : rf(14),
      paddingHorizontal: rs(12),
      textAlign: 'left',
    },
    inputIconLeft: { position: 'absolute', left: rs(12), zIndex: 1 },
    inputIconRight: { position: 'absolute', right: rs(12), zIndex: 1 },

    dateToggle: {
      flexDirection: 'row',
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      height: isTablet ? rs(52) : rs(46),
      padding: rs(4),
    },
    dateBtn: {
      flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: rs(6),
    },
    dateBtnActive: { backgroundColor: THEME.border },
    dateText: { color: THEME.textMuted, fontSize: isTablet ? rf(14) : rf(13), fontWeight: '600' },
    dateTextActive: { color: THEME.primary },

    pillsRow: { flexDirection: 'row', gap: rs(8), flexWrap: 'wrap' },
    pillBtn: {
      flexDirection: 'row', alignItems: 'center', gap: rs(6),
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      paddingHorizontal: rs(12), paddingVertical: rs(6),
      borderRadius: rs(16),
      marginBottom: rs(4),
    },
    pillBtnActive: { borderColor: THEME.primary },
    pillText: { color: THEME.textMuted, fontSize: rf(10), fontWeight: '800' },
    pillTextActive: { color: THEME.primary },
    pillDot: { width: rs(6), height: rs(6), borderRadius: rs(3), backgroundColor: THEME.border },
    pillDotActive: { backgroundColor: THEME.primary },

    checkboxContainer: { flexDirection: 'row', alignItems: 'center', gap: rs(8) },
    checkboxBox: {
      width: rs(18), height: rs(18), borderRadius: rs(4),
      borderWidth: 1, borderColor: THEME.border,
      backgroundColor: THEME.bg,
      justifyContent: 'center', alignItems: 'center',
    },
    checkboxChecked: { backgroundColor: THEME.primary, borderColor: THEME.primary },
    checkboxLabel: { color: THEME.text, fontSize: rf(13), fontWeight: '600' },

    methodBox: {
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      padding: rs(12),
      alignItems: 'flex-start',
      width: '100%',
    },

    submitBtn: {
      backgroundColor: THEME.primary,
      paddingHorizontal: rs(24), paddingVertical: rs(14),
      borderRadius: rs(8),
      minWidth: rs(140), alignItems: 'center',
    },
    submitText: { color: '#FFF', fontSize: rf(14), fontWeight: '800', textTransform: 'uppercase' },

    modalOverlay: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'center', alignItems: 'center', padding: rs(20),
    },
    modalContent: {
      backgroundColor: THEME.surface,
      width: '100%',
      borderRadius: rs(16),
      borderWidth: 1, borderColor: THEME.border,
      padding: rs(20),
    },
    modalTitle: { color: THEME.text, fontSize: rf(16), fontWeight: '700', marginBottom: rs(16), textAlign: 'center' },
    optionBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
      paddingVertical: rs(13), paddingHorizontal: rs(16),
      borderBottomWidth: 1, borderBottomColor: THEME.border,
    },
    optionBtnActive: { backgroundColor: THEME.bg },
    optionText: { color: THEME.text, fontSize: rf(14), marginLeft: rs(12), textAlign: 'left' },
    optionTextActive: { color: THEME.primary, fontWeight: '700' },
    noResults: { color: THEME.textMuted, textAlign: 'center', padding: rs(20), fontSize: rf(14) },
    alertContent: {
      backgroundColor: THEME.surface,
      width: '90%',
      maxWidth: 420,
      borderRadius: rs(24),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(24),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
    },
    alertIconBg: {
      width: rs(64), height: rs(64), borderRadius: rs(32),
      justifyContent: 'center', alignItems: 'center',
      marginBottom: rs(16),
    },
    alertTitle: {
      color: THEME.text, fontSize: rf(18), fontWeight: '800',
      marginBottom: rs(8), textAlign: 'center',
    },
    alertText: {
      color: THEME.textMuted, fontSize: rf(14), textAlign: 'center',
      marginBottom: rs(24), lineHeight: rf(22),
    },
    alertOkBtn: {
      borderRadius: rs(12), height: rs(50),
      justifyContent: 'center', alignItems: 'center', width: '100%',
    },
    alertOkBtnText: { color: '#FFF', fontSize: rf(14), fontWeight: '700' },
    confirmContent: {
      backgroundColor: THEME.surface,
      width: '90%',
      maxWidth: 420,
      borderRadius: rs(24),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(24),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
    },
    confirmIconBg: {
      width: rs(64), height: rs(64), borderRadius: rs(32),
      backgroundColor: THEME.primary + '1a',
      justifyContent: 'center', alignItems: 'center',
      marginBottom: rs(16),
    },
    confirmTitle: {
      color: THEME.text, fontSize: rf(18), fontWeight: '800',
      marginBottom: rs(8), textAlign: 'center',
    },
    confirmText: {
      color: THEME.textMuted, fontSize: rf(14), textAlign: 'center',
      marginBottom: rs(24), lineHeight: rf(22),
    },
    confirmActions: { flexDirection: 'row-reverse', gap: rs(12), width: '100%' },
    confirmBtn: {
      flex: 1, height: rs(50), borderRadius: rs(12),
      backgroundColor: THEME.primary,
      justifyContent: 'center', alignItems: 'center',
    },
    confirmBtnText: { color: '#FFF', fontSize: rf(14), fontWeight: '700' },
    cancelBtn: {
      flex: 1, height: rs(50), borderRadius: rs(12),
      backgroundColor: THEME.border,
      justifyContent: 'center', alignItems: 'center',
    },
    cancelBtnText: { color: THEME.textMuted, fontSize: rf(14), fontWeight: '700' },
  });
};
