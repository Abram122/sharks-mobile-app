import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal,
  ScrollView, Platform, useWindowDimensions
} from 'react-native';
import {
  ChevronDown, Check, Search, CheckCircle2, XCircle,
  AlertCircle, Info, HelpCircle, Clock, Plus
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { getCachedTicketStyles } from '../theme/ticketStyles';
import { rf } from '../theme/responsive';

export function Block({ children, style }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  return (
    <View style={[styles.block, style]}>
      {children}
    </View>
  );
}

export function Label({ text, required }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  return (
    <Text style={styles.label}>
      {text}
      {required && <Text style={{ color: THEME.danger }}> *</Text>}
    </Text>
  );
}

export function DarkInput({
  value,
  onChangeText,
  placeholder,
  icon: Icon,
  rightIcon: RightIcon,
  keyboardType = 'default',
  editable = true,
  error,
  style
}) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  const hasError = !!error;
  return (
    <View style={{ width: '100%' }}>
      <View style={[styles.inputContainer, hasError && styles.inputContainerError, style, !editable && { opacity: 0.7 }]}>
        {Icon && <Icon size={16} color={hasError ? (THEME.danger || '#EF4444') : THEME.textMuted} style={styles.inputIconLeft} />}
        <TextInput
          style={[styles.input, Icon && { paddingLeft: 36 }, RightIcon && { paddingRight: 36 }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={THEME.textMuted}
          keyboardType={keyboardType}
          editable={editable}
        />
        {RightIcon && <RightIcon size={16} color={THEME.textMuted} style={styles.inputIconRight} />}
      </View>
      {typeof error === 'string' && error.trim().length > 0 && (
        <Text style={styles.errorText}>{error}</Text>
      )}
    </View>
  );
}

export function DarkSelect({ value, options = [], onSelect, placeholder = 'Select...', error, style }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  const [open, setOpen] = useState(false);
  const selectedOption = (Array.isArray(options) ? options : []).find(o => String(o.value) === String(value));
  const hasError = !!error;

  return (
    <View style={{ width: '100%' }}>
      <TouchableOpacity
        style={[styles.inputContainer, hasError && styles.inputContainerError, style]}
        activeOpacity={0.7}
        onPress={() => setOpen(true)}
      >
        <ChevronDown size={16} color={hasError ? (THEME.danger || '#EF4444') : THEME.textMuted} style={styles.inputIconLeft} />
        <Text style={[styles.input, !selectedOption && { color: THEME.textMuted }, { paddingLeft: 36, textAlign: 'left', textAlignVertical: 'center', lineHeight: width >= 600 ? 48 : 44 }]}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
      </TouchableOpacity>
      {typeof error === 'string' && error.trim().length > 0 && (
        <Text style={styles.errorText}>{error}</Text>
      )}

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
            <ScrollView style={{ maxHeight: 300 }}>
              {(Array.isArray(options) ? options : []).length === 0 ? (
                <Text style={styles.noResults}>{placeholder || 'No options available'}</Text>
              ) : (
                (Array.isArray(options) ? options : []).map(opt => {
                  const isSelected = String(value) === String(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.optionBtn, isSelected && styles.optionBtnActive]}
                      onPress={() => { onSelect(opt.value); setOpen(false); }}
                    >
                      {isSelected && <Check size={16} color={THEME.primary} />}
                      <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export function TogglePill({ label, active, onPress }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  return (
    <TouchableOpacity
      style={[styles.pillBtn, active && styles.pillBtnActive]}
      onPress={onPress}
    >
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
      <View style={[styles.pillDot, active && styles.pillDotActive]} />
    </TouchableOpacity>
  );
}

export function CheckboxRight({ label, checked, onPress }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  return (
    <TouchableOpacity style={styles.checkboxContainer} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.checkboxBox, checked && styles.checkboxChecked]}>
        {checked && <Check size={12} color={THEME.surface} />}
      </View>
      <Text style={styles.checkboxLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export function SearchableSelect({ label, value, options = [], onSelect, placeholder = 'Select an option', icon: Icon, allowCustom = false, error }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const hasError = !!error;

  const selectedOption = options.find(o => String(o.value) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : (value || placeholder);
  const filteredOptions = options.filter(opt => opt.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <View style={{ width: '100%' }}>
      <TouchableOpacity style={[styles.inputContainer, hasError && styles.inputContainerError]} activeOpacity={0.7} onPress={() => { setSearch(''); setOpen(true); }}>
        <ChevronDown size={16} color={hasError ? (THEME.danger || '#EF4444') : THEME.textMuted} style={styles.inputIconLeft} />
        <Text style={[styles.input, (!selectedOption && !value) && { color: THEME.textMuted }, { paddingLeft: 36, paddingRight: Icon ? 36 : 12, textAlign: 'left', textAlignVertical: 'center', lineHeight: width >= 600 ? 48 : 44 }]}>
          {displayLabel}
        </Text>
        {Icon && <Icon size={16} color={THEME.textMuted} style={styles.inputIconRight} />}
      </TouchableOpacity>
      {typeof error === 'string' && error.trim().length > 0 && (
        <Text style={styles.errorText}>{error}</Text>
      )}

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}
          >
            <Text style={styles.modalTitle}>{label}</Text>

            <View style={[styles.inputContainer, { marginBottom: 16 }]}>
              <Search size={16} color={THEME.textMuted} style={styles.inputIconLeft} />
              <TextInput
                style={[styles.input, { paddingLeft: 36 }]}
                placeholder="Search..."
                placeholderTextColor={THEME.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <ScrollView style={{ maxHeight: 300 }}>
              {allowCustom && search.trim().length > 0 && !options.some(o => o.label.toLowerCase() === search.trim().toLowerCase()) && (
                <TouchableOpacity
                  style={[styles.optionBtn, { backgroundColor: THEME.primary + '18', marginBottom: 8, borderRadius: 10 }]}
                  onPress={() => { onSelect(search.trim()); setOpen(false); }}
                >
                  <Plus size={16} color={THEME.primary} />
                  <Text style={[styles.optionText, { color: THEME.primary, fontWeight: '700' }]}>
                    Use "{search.trim()}"
                  </Text>
                </TouchableOpacity>
              )}

              {filteredOptions.length === 0 && (!allowCustom || !search.trim()) ? (
                <Text style={styles.noResults}>No results found</Text>
              ) : (
                filteredOptions.map(opt => {
                  const isSelected = String(value) === String(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.optionBtn, isSelected && styles.optionBtnActive]}
                      onPress={() => { onSelect(opt.value); setOpen(false); }}
                    >
                      {isSelected && <Check size={16} color={THEME.primary} />}
                      <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

export function CustomAlertModal({ config, onClose }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);

  if (!config?.visible) return null;

  return (
    <Modal visible={config.visible} transparent animationType="fade">
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.alertContent} onStartShouldSetResponder={() => true}>
          <View style={[styles.alertIconBg, {
            backgroundColor: config.icon === 'success' ? '#10B9811a' :
              config.icon === 'error' ? '#EF44441a' :
              config.icon === 'warning' ? '#F59E0B1a' : THEME.primary + '1a'
          }]}>
            {config.icon === 'success' && <CheckCircle2 size={32} color="#10B981" />}
            {config.icon === 'error' && <XCircle size={32} color="#EF4444" />}
            {config.icon === 'warning' && <AlertCircle size={32} color="#F59E0B" />}
            {config.icon === 'info' && <Info size={32} color={THEME.primary} />}
          </View>

          <Text style={styles.alertTitle}>{config.title}</Text>
          <Text style={styles.alertText}>{config.text}</Text>

          <TouchableOpacity
            style={[styles.alertOkBtn, {
              backgroundColor: config.icon === 'success' ? '#10B981' :
                config.icon === 'error' ? '#EF4444' :
                config.icon === 'warning' ? '#F59E0B' : THEME.primary
            }]}
            activeOpacity={0.8}
            onPress={() => {
              onClose();
              if (config.onOk) config.onOk();
            }}
          >
            <Text style={styles.alertOkBtnText}>OK</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export function CustomConfirmModal({ config, onClose }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = getCachedTicketStyles(THEME, width);

  if (!config?.visible) return null;

  return (
    <Modal visible={config.visible} transparent animationType="fade">
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.confirmContent} onStartShouldSetResponder={() => true}>
          <View style={styles.confirmIconBg}>
            <HelpCircle size={32} color={THEME.primary} />
          </View>

          <Text style={styles.confirmTitle}>{config.title}</Text>
          <Text style={styles.confirmText}>{config.text}</Text>

          <View style={styles.confirmActions}>
            <TouchableOpacity
              style={styles.confirmBtn}
              activeOpacity={0.8}
              onPress={() => {
                onClose();
                if (config.onConfirm) config.onConfirm();
              }}
            >
              <Text style={styles.confirmBtnText}>Yes, do it!</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              activeOpacity={0.8}
              onPress={() => {
                onClose();
                if (config.onCancel) config.onCancel();
              }}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

export function ToastBanner({ toast }) {
  const { THEME } = useTheme();
  if (!toast?.visible) return null;

  return (
    <View style={{
      position: 'absolute',
      top: Platform.OS === 'ios' ? 50 : 20,
      left: 16,
      right: 16,
      backgroundColor: THEME.surface,
      borderRadius: 8,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 5,
      borderLeftWidth: 5,
      borderLeftColor: toast.type === 'success' ? '#10B981' : toast.type === 'error' ? '#EF4444' : toast.type === 'warning' ? '#F59E0B' : '#3B82F6',
      zIndex: 9999,
    }}>
      {toast.type === 'success' && <CheckCircle2 size={20} color="#10B981" />}
      {toast.type === 'error' && <XCircle size={20} color="#EF4444" />}
      {toast.type === 'warning' && <AlertCircle size={20} color="#F59E0B" />}
      {toast.type === 'info' && <Info size={20} color="#3B82F6" />}
      <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
    </View>
  );
}

export function TimePickerModal({ visible, onClose, onSelect, initialTime }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;

  const [selectedHour, setSelectedHour] = useState(initialTime ? initialTime.split(':')[0] : '23');
  const [selectedMinute, setSelectedMinute] = useState(initialTime ? initialTime.split(':')[1] : '30');

  useEffect(() => {
    if (initialTime && initialTime.includes(':')) {
      const parts = initialTime.split(':');
      setSelectedHour(parts[0]);
      setSelectedMinute(parts[1]);
    } else if (!initialTime) {
      setSelectedHour('23');
      setSelectedMinute('30');
    }
  }, [initialTime, visible]);

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const minutes = ['00', '15', '30', '45'];

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
        activeOpacity={1}
        onPress={onClose}
      >
        <View
          style={{ backgroundColor: THEME.surface, borderRadius: 16, width: '100%', maxWidth: 500, padding: 20, borderWidth: 1, borderColor: THEME.border }}
          onStartShouldSetResponder={() => true}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, justifyContent: 'center' }}>
            <Clock size={20} color={THEME.primary} />
            <Text style={{ color: THEME.text, fontSize: rf(16), fontWeight: '800' }}>اختر وقت التحرك</Text>
          </View>

          <Text style={{ color: THEME.textMuted, fontSize: rf(12), fontWeight: '700', marginBottom: 8, textAlign: 'right' }}>الساعة</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 16 }}>
            {hours.map(h => (
              <TouchableOpacity
                key={h}
                style={{
                  width: (isTablet ? 460 : width - 72) / 6 - 6,
                  height: 36,
                  backgroundColor: selectedHour === h ? THEME.primary : THEME.bg,
                  borderWidth: 1,
                  borderColor: selectedHour === h ? THEME.primary : THEME.border,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
                onPress={() => setSelectedHour(h)}
              >
                <Text style={{ color: selectedHour === h ? '#fff' : THEME.text, fontWeight: '700', fontSize: rf(12) }}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ color: THEME.textMuted, fontSize: rf(12), fontWeight: '700', marginBottom: 8, textAlign: 'right' }}>الدقيقة</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 24 }}>
            {minutes.map(m => (
              <TouchableOpacity
                key={m}
                style={{
                  width: (isTablet ? 460 : width - 72) / 4 - 6,
                  height: 38,
                  backgroundColor: selectedMinute === m ? THEME.primary : THEME.bg,
                  borderWidth: 1,
                  borderColor: selectedMinute === m ? THEME.primary : THEME.border,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
                onPress={() => setSelectedMinute(m)}
              >
                <Text style={{ color: selectedMinute === m ? '#fff' : THEME.text, fontWeight: '700', fontSize: rf(12) }}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity
              style={{
                flex: 1,
                height: 44,
                backgroundColor: THEME.primary,
                borderRadius: 8,
                justifyContent: 'center',
                alignItems: 'center'
              }}
              onPress={() => {
                onSelect(`${selectedHour}:${selectedMinute}`);
                onClose();
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: rf(14) }}>تأكيد</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flex: 1,
                height: 44,
                backgroundColor: THEME.surface,
                borderWidth: 1,
                borderColor: THEME.border,
                borderRadius: 8,
                justifyContent: 'center',
                alignItems: 'center'
              }}
              onPress={onClose}
            >
              <Text style={{ color: THEME.text, fontWeight: '800', fontSize: rf(14) }}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}
