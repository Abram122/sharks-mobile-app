import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, StyleSheet, FlatList, Dimensions, KeyboardAvoidingView, Platform } from 'react-native';
import { Search, X, Check, ChevronDown, CheckSquare, Square, Crown } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { radius, shadows } from '../theme/tokens';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * Universal Searchable Select & Multi-Select Component
 * Replaces horizontal swipers and basic dropdowns with an accessible, high-performance searchable modal.
 *
 * Props:
 * @param {string} label - Display label
 * @param {string|Array} value - Selected value (string for single, Array for multi)
 * @param {Array} options - Array of { value, label, subtitle?, badge?, icon? }
 * @param {Function} onSelect - Callback receiving selected value or array of values
 * @param {boolean} isMulti - Enable multiple selection mode
 * @param {string} placeholder - Placeholder text
 * @param {Component} icon - Left Icon component
 * @param {boolean} clearable - Show clear button when value is present
 * @param {boolean} disabled - Disable trigger button
 * @param {string} leaderId - Optional: current leader ID for photographer lists
 * @param {Function} onLeaderSelect - Optional: callback when leader crown is selected
 * @param {string} leaderLabel - Label for leader badge (default: 'القائد')
 */
export function SmartSelect({
  label,
  value,
  options = [],
  onSelect,
  isMulti = false,
  placeholder = 'اختر...',
  searchPlaceholder = 'بحث...',
  icon: Icon,
  clearable = true,
  disabled = false,
  leaderId,
  onLeaderSelect,
  leaderLabel = 'القائد',
  style,
  containerStyle,
}) {
  const { THEME } = useTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Selected values set for O(1) lookup
  const selectedValues = useMemo(() => {
    if (isMulti) {
      return new Set(Array.isArray(value) ? value.map(String) : []);
    }
    return new Set(value !== undefined && value !== null && value !== '' ? [String(value)] : []);
  }, [value, isMulti]);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.toLowerCase().trim();
    return options.filter(opt =>
      (opt.label && opt.label.toLowerCase().includes(q)) ||
      (opt.subtitle && opt.subtitle.toLowerCase().includes(q)) ||
      (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [options, search]);

  // Selected item labels for display
  const displaySummary = useMemo(() => {
    if (isMulti) {
      const selectedOpts = options.filter(o => selectedValues.has(String(o.value)));
      if (selectedOpts.length === 0) return null;
      if (selectedOpts.length === 1) return selectedOpts[0].label;
      if (selectedOpts.length === 2) return `${selectedOpts[0].label}، ${selectedOpts[1].label}`;
      return `${selectedOpts[0].label}، ${selectedOpts[1].label} (+${selectedOpts.length - 2})`;
    } else {
      const found = options.find(o => String(o.value) === String(value));
      return found ? found.label : null;
    }
  }, [options, selectedValues, isMulti, value]);

  const handleOpen = () => {
    if (disabled) return;
    setSearch('');
    setModalOpen(true);
  };

  const handleSingleSelect = (optValue) => {
    onSelect?.(optValue);
    setSearch('');
    setModalOpen(false);
  };

  const handleMultiToggle = (optValue) => {
    const stringVal = String(optValue);
    const currentArray = Array.isArray(value) ? [...value] : [];
    let updated;
    if (selectedValues.has(stringVal)) {
      updated = currentArray.filter(v => String(v) !== stringVal);
    } else {
      updated = [...currentArray, optValue];
    }
    onSelect?.(updated);
    // Automatically clear search so the user can immediately search for the next photographer
    setSearch('');
  };

  const handleSelectAll = () => {
    const allVals = options.map(o => o.value);
    onSelect?.(allVals);
  };

  const handleClearAll = () => {
    if (isMulti) {
      onSelect?.([]);
    } else {
      onSelect?.('');
    }
  };

  const selectedCount = selectedValues.size;

  return (
    <View style={[{ marginBottom: 12 }, containerStyle]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: THEME.text }]}>{label}</Text>
          {isMulti && selectedCount > 0 && (
            <View style={[styles.countBadge, { backgroundColor: THEME.primary + '18' }]}>
              <Text style={[styles.countBadgeText, { color: THEME.primary }]}>
                {selectedCount} محدد
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* Trigger Input Box */}
      <TouchableOpacity
        style={[
          styles.triggerBox,
          { backgroundColor: THEME.surface, borderColor: selectedCount > 0 ? THEME.primary : THEME.border },
          disabled && { opacity: 0.6 },
          style
        ]}
        onPress={handleOpen}
        activeOpacity={0.7}
        disabled={disabled}
      >
        <ChevronDown size={16} color={THEME.textMuted} style={styles.leftChevron} />

        <View style={styles.contentRow}>
          {displaySummary ? (
            <Text style={[styles.selectedText, { color: THEME.text }]} numberOfLines={1}>
              {displaySummary}
            </Text>
          ) : (
            <Text style={[styles.placeholderText, { color: THEME.textMuted }]} numberOfLines={1}>
              {placeholder}
            </Text>
          )}
        </View>

        {Icon && <Icon size={16} color={THEME.textMuted} style={styles.rightIcon} />}
      </TouchableOpacity>

      {/* Searchable Options Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoid}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setModalOpen(false)}
          >
            <View
              style={[styles.modalCard, { backgroundColor: THEME.surface, borderColor: THEME.border }]}
              onStartShouldSetResponder={() => true}
            >
              {/* Modal Header */}
              <View style={[styles.modalHeader, { borderBottomColor: THEME.border }]}>
                <TouchableOpacity onPress={() => setModalOpen(false)} style={styles.closeBtn}>
                  <X size={20} color={THEME.textMuted} />
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { color: THEME.text }]}>{label || placeholder}</Text>
              </View>

              {/* Search Box */}
              <View style={[styles.searchContainer, { backgroundColor: THEME.bg, borderColor: THEME.border }]}>
                <Search size={16} color={THEME.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={[styles.searchInput, { color: THEME.text }]}
                  placeholder={searchPlaceholder}
                  placeholderTextColor={THEME.textMuted}
                  value={search}
                  onChangeText={setSearch}
                  autoFocus={false}
                />
                {search ? (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <X size={16} color={THEME.textMuted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* Multi-Select Toolbar Actions */}
              {isMulti && (
                <View style={[styles.multiToolbar, { borderBottomColor: THEME.border }]}>
                  <TouchableOpacity onPress={handleSelectAll} style={styles.toolbarBtn}>
                    <Text style={[styles.toolbarBtnText, { color: THEME.primary }]}>تحديد الكل ({options.length})</Text>
                  </TouchableOpacity>
                  {selectedCount > 0 && (
                    <TouchableOpacity onPress={handleClearAll} style={styles.toolbarBtn}>
                      <Text style={[styles.toolbarBtnText, { color: THEME.danger }]}>إلغاء التحديد</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Options List */}
              <FlatList
                data={filteredOptions}
                keyExtractor={(item, idx) => String(item.value ?? idx)}
                style={{ maxHeight: SCREEN_HEIGHT * 0.38 }}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: THEME.textMuted }]}>
                      لا توجد نتائج مطابقة
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const isSelected = selectedValues.has(String(item.value));
                  const isLeader = leaderId && String(leaderId) === String(item.value);

                  return (
                    <TouchableOpacity
                      style={[
                        styles.optionRow,
                        { borderBottomColor: THEME.border },
                        isSelected && { backgroundColor: THEME.primary + '10' }
                      ]}
                      activeOpacity={0.7}
                      onPress={() => {
                        if (isMulti) {
                          handleMultiToggle(item.value);
                        } else {
                          handleSingleSelect(item.value);
                        }
                      }}
                    >
                      {/* Left: Checkmark or checkbox */}
                      <View style={styles.optionCheckContainer}>
                        {isMulti ? (
                          isSelected ? (
                            <CheckSquare size={18} color={THEME.primary} />
                          ) : (
                            <Square size={18} color={THEME.border} />
                          )
                        ) : (
                          isSelected && <Check size={18} color={THEME.primary} />
                        )}
                      </View>

                      {/* Middle: Label and Subtitle */}
                      <View style={styles.optionTextContainer}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text
                            style={[
                              styles.optionLabel,
                              { color: isSelected ? THEME.primary : THEME.text },
                              isSelected && { fontWeight: '800' }
                            ]}
                          >
                            {item.label}
                          </Text>
                          {item.badge && (
                            <View style={[styles.itemBadge, { backgroundColor: THEME.border }]}>
                              <Text style={[styles.itemBadgeText, { color: THEME.textMuted }]}>{item.badge}</Text>
                            </View>
                          )}
                        </View>
                        {item.subtitle ? (
                          <Text style={[styles.optionSubtitle, { color: THEME.textMuted }]}>
                            {item.subtitle}
                          </Text>
                        ) : null}
                      </View>

                      {/* Right: Optional Leader Button for Photographers */}
                      {onLeaderSelect && isSelected && (
                        <TouchableOpacity
                          style={[
                            styles.leaderBtn,
                            {
                              backgroundColor: isLeader ? '#F59E0B' : THEME.surface,
                              borderColor: isLeader ? '#F59E0B' : THEME.border
                            }
                          ]}
                          onPress={(e) => {
                            e.stopPropagation();
                            onLeaderSelect(item.value);
                          }}
                        >
                          <Crown size={12} color={isLeader ? '#fff' : '#F59E0B'} />
                          <Text style={[styles.leaderBtnText, { color: isLeader ? '#fff' : THEME.text }]}>
                            {isLeader ? leaderLabel : 'تعيين كقائد'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </TouchableOpacity>
                  );
                }}
              />

              {/* Modal Bottom Actions */}
              <View style={[styles.modalFooter, { borderTopColor: THEME.border }]}>
                {clearable && !isMulti && selectedCount > 0 && (
                  <TouchableOpacity
                    style={[styles.clearBtn, { borderColor: THEME.border }]}
                    onPress={() => {
                      onSelect?.('');
                      setModalOpen(false);
                    }}
                  >
                    <Text style={[styles.clearBtnText, { color: THEME.danger }]}>مسح الاختيار</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.confirmBtn, { backgroundColor: THEME.primary }]}
                  onPress={() => setModalOpen(false)}
                >
                  <Text style={styles.confirmBtnText}>
                    {isMulti ? `تأكيد (${selectedCount})` : 'إغلاق'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

export default SmartSelect;

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  triggerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  leftChevron: {
    marginLeft: 4,
  },
  contentRow: {
    flex: 1,
    paddingHorizontal: 8,
    alignItems: 'flex-start',
  },
  selectedText: {
    fontSize: 14,
    fontWeight: '700',
  },
  placeholderText: {
    fontSize: 14,
  },
  rightIcon: {
    marginRight: 4,
  },
  keyboardAvoid: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  modalCard: {
    width: '100%',
    maxWidth: 500,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  multiToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  toolbarBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  toolbarBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  optionCheckContainer: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextContainer: {
    flex: 1,
    paddingHorizontal: 8,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  itemBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  itemBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  leaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  leaderBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
  },
  clearBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  confirmBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
