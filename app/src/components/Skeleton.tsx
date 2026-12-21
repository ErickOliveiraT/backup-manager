import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, radius } from '../theme';

function Block({ width, height = 12, style }: { width: DimensionValue; height?: number; style?: object }) {
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);
  return <Animated.View style={[{ width, height, borderRadius: 6, backgroundColor: colors.line, opacity }, style]} />;
}

export function CardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Block width="45%" height={14} />
        <Block width={64} height={18} style={{ borderRadius: 9 }} />
      </View>
      <Block width="35%" />
      <Block width="65%" />
      <View style={styles.row}>
        <Block width="40%" />
        <Block width={60} height={18} />
      </View>
    </View>
  );
}

export function RowSkeleton() {
  return (
    <View style={[styles.card, { gap: 8 }]}>
      <Block width="50%" height={14} />
      <Block width="35%" />
    </View>
  );
}

export function StatSkeleton() {
  return (
    <View style={[styles.card, { flex: 1, minHeight: 108, marginBottom: 0 }]}>
      <Block width="50%" />
      <Block width="40%" height={24} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 14,
    gap: 12,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
