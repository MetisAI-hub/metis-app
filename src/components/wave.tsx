// Voice waveform for the ring. Bars dance while someone is talking and sit
// low and grey when the line is quiet.
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { color } from '@/theme';

const N = 34;
const REST = [10, 18, 30, 22, 40, 56, 34, 48, 60, 38, 26, 44, 58, 36, 20, 30, 46, 62, 40, 28, 16, 34, 50, 30, 18, 12, 24, 36, 22, 14, 8, 6, 10, 6];

export function Wave({ active, tint = color.blaze }: { active: boolean; tint?: string }) {
  const vals = useRef(REST.map((h) => new Animated.Value(h * 0.35))).current;

  useEffect(() => {
    if (!active) {
      Animated.parallel(
        vals.map((v, i) => Animated.timing(v, { toValue: REST[i] * 0.35, duration: 250, useNativeDriver: false })),
      ).start();
      return;
    }
    let live = true;
    const beat = () => {
      if (!live) return;
      Animated.parallel(
        vals.map((v) =>
          Animated.timing(v, {
            toValue: 6 + Math.random() * 56,
            duration: 140 + Math.random() * 120,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
        ),
      ).start(beat);
    };
    beat();
    return () => {
      live = false;
    };
  }, [active, vals]);

  return (
    <View style={s.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {vals.map((v, i) => (
        <Animated.View
          key={i}
          style={[s.bar, { height: v, backgroundColor: active && i < N * 0.62 ? tint : active ? color.tick : color.line }]}
        />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bar: { width: 4, borderRadius: 2 },
});
