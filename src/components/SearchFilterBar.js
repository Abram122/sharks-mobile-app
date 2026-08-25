import React, { memo } from 'react';
import { View, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';

function SearchFilterBar({
  value,
  onChangeText,
  placeholder = 'بحث...',
  onClear,
  rightElement = null,
  containerStyle,
  style,
  inputStyle,
}) {
  const { THEME } = useTheme();

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChangeText) {
      onChangeText('');
    }
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: THEME.surface,
            borderColor: THEME.border,
          },
          style,
        ]}
      >
        <Search size={16} color={THEME.textMuted} style={styles.searchIcon} />
        <TextInput
          style={[
            styles.input,
            { color: THEME.text },
            inputStyle,
          ]}
          placeholder={placeholder}
          placeholderTextColor={THEME.textMuted}
          value={value}
          onChangeText={onChangeText}
          scrollEnabled={false}
          multiline={false}
          returnKeyType="search"
          clearButtonMode="never"
        />
        {value ? (
          <TouchableOpacity
            onPress={handleClear}
            style={styles.clearBtn}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <View style={[styles.clearCircle, { backgroundColor: THEME.border }]}>
              <X size={12} color={THEME.textMuted} />
            </View>
          </TouchableOpacity>
        ) : null}
      </View>
      {rightElement}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  searchIcon: {
    marginRight: spacing.xs,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
  },
  clearBtn: {
    paddingLeft: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default memo(SearchFilterBar);
