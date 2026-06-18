import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { HomeComponent } from '../../data/types';
import { PADDING_LEFT, COLORS } from '../../theme/constants';

interface Props {
  component: HomeComponent;
}

export const PlaceholderSection = memo(function PlaceholderSection({
  component,
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{component.sectionTitle}</Text>
      <View style={styles.placeholder}>
        <Text style={styles.label}>
          {component.componentType} — {component.titles.length} titles
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    paddingHorizontal: PADDING_LEFT,
    marginBottom: 8,
  },
  placeholder: {
    height: 120,
    marginHorizontal: PADDING_LEFT,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
});
