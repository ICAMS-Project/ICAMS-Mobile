import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '@/shared/theme/colors';

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: ViewStyle;
}

const variantStyles: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
  primary: {
    bg: colors.primaryLight,
    text: colors.primaryDark,
    border: '#BFDBFE',
  },
  success: {
    bg: colors.successBg,
    text: '#047857',
    border: '#A7F3D0',
  },
  warning: {
    bg: '#FEF3C7',
    text: '#B45309',
    border: '#FDE68A',
  },
  danger: {
    bg: colors.errorBg,
    text: colors.error,
    border: '#FECACA',
  },
  neutral: {
    bg: colors.secondary,
    text: colors.secondaryForeground,
    border: colors.border,
  },
};

export const Badge: React.FC<BadgeProps> = ({ label, variant = 'neutral', style }) => {
  const palette = variantStyles[variant];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
});
