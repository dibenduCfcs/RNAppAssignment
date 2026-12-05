import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TraitDescriptor } from '../config/constants';
import { AppTheme } from '../config/theme';

interface TraitScaleBarProps {
  descriptor: TraitDescriptor;
  value: number;
  theme: AppTheme;
}

export const TraitScaleBar: React.FC<TraitScaleBarProps> = React.memo(
  ({ descriptor, value, theme }) => {
    const isFivePoint = descriptor.maxValue === 5;
    const clampedRatio = Math.max(0, Math.min(1, value / descriptor.maxValue));

    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
        accessibilityLabel={`${descriptor.label}: ${value} out of ${descriptor.maxValue}${descriptor.unit ? ` ${descriptor.unit}` : ''}`}>
        <View style={styles.header}>
          <Text style={[styles.label, { color: theme.colors.textPrimary }]}>
            {descriptor.label}
          </Text>
          <Text style={[styles.value, { color: theme.colors.accent }]}>
            {descriptor.unit
              ? `${value} ${descriptor.unit}`
              : `${value} / ${descriptor.maxValue}`}
          </Text>
        </View>

        {isFivePoint ? (
          <View style={styles.segmentsRow}>
            {[1, 2, 3, 4, 5].map(step => {
              const filled = value >= step;
              return (
                <View
                  key={step}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: filled
                        ? theme.colors.accent
                        : theme.colors.surfaceMuted,
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : (
          <View
            style={[
              styles.continuousTrack,
              { backgroundColor: theme.colors.surfaceMuted },
            ]}>
            <View
              style={[
                styles.continuousFill,
                {
                  width: `${Math.round(clampedRatio * 100)}%`,
                  backgroundColor: theme.colors.accent,
                },
              ]}
            />
          </View>
        )}

        <View style={styles.anchors}>
          <Text style={[styles.anchorText, { color: theme.colors.textMuted }]}>
            {descriptor.lowLabel}
          </Text>
          <Text style={[styles.anchorText, { color: theme.colors.textMuted }]}>
            {descriptor.highLabel}
          </Text>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  value: {
    fontSize: 13,
    fontWeight: '700',
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flex: 1,
    height: 8,
    borderRadius: 4,
  },
  continuousTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  continuousFill: {
    height: '100%',
    borderRadius: 4,
  },
  anchors: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  anchorText: {
    fontSize: 11,
  },
});
