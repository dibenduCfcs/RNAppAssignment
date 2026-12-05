import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HEADER_ITEM_HEIGHT } from '../config/constants';
import { AppTheme } from '../config/theme';

interface GroupHeaderProps {
  groupName: string;
  count: number;
  theme: AppTheme;
}

export const GroupHeader: React.FC<GroupHeaderProps> = React.memo(
  ({ groupName, count, theme }) => (
    <View
      style={[
        styles.container,
        {
          height: HEADER_ITEM_HEIGHT,
          backgroundColor: theme.colors.background,
          borderBottomColor: theme.colors.border,
        },
      ]}
      accessibilityRole="header">
      <Text
        style={[styles.title, { color: theme.colors.textPrimary }]}
        numberOfLines={1}>
        {groupName}
      </Text>
      <View
        style={[
          styles.badge,
          { backgroundColor: theme.colors.accentSoft },
        ]}>
        <Text style={[styles.badgeText, { color: theme.colors.accent }]}>
          {count}
        </Text>
      </View>
    </View>
  ),
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
