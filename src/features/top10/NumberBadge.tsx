import React, { memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface Props {
  number: number;
}

export const NumberBadge = memo(function NumberBadge({ number }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.number}>{number}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 8,
    left: 8,
  },
  number: {
    fontSize: 64,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    lineHeight: 70,
  },
});
