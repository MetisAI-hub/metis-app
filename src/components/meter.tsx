// Instrument pieces from the design mockup: the status row, the compact form
// ring and the labelled tick meter.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { color, font } from '@/theme';

/** Top row on every main screen: METIS on the left, a live dot and status on the right. */
export function StatusRow({ status, dot = true, right, onLogo }: { status: string; dot?: boolean; right?: ReactNode; onLogo?: () => void }) {
  return (
    <View style={s.status}>
      <Pressable onPress={onLogo} disabled={!onLogo} hitSlop={10}>
        <Text style={[s.mono, { color: color.bone, fontFamily: font.monoBold }]}>METIS</Text>
      </Pressable>
      <View style={s.statusRight}>
        {dot ? <View style={s.dot} /> : null}
        <Text style={s.mono}>{status}</Text>
        {right}
      </View>
    </View>
  );
}

/** Compact form ring: dotted outer ticks, a bone arc for the value, an orange marker. */
export function MiniDial({ value, label = 'FORM', size = 132 }: { value: number | null; label?: string; size?: number }) {
  const c = size / 2;
  const r = size * 0.333;
  const circ = 2 * Math.PI * r;
  const v = value ?? 0;
  const ang = ((v / 100) * 360 - 90) * (Math.PI / 180);
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={c} cy={c} r={size * 0.44} stroke="#3A3835" strokeWidth={size * 0.068} strokeDasharray="1.2 6.4" fill="none" />
        <Circle cx={c} cy={c} r={r} stroke={color.line} strokeWidth={3} fill="none" />
        {value != null ? (
          <>
            <Circle
              cx={c}
              cy={c}
              r={r}
              stroke={color.bone}
              strokeWidth={3}
              fill="none"
              strokeDasharray={`${(v / 100) * circ} ${circ}`}
              transform={`rotate(-90 ${c} ${c})`}
            />
            <Circle cx={c + r * Math.cos(ang)} cy={c + r * Math.sin(ang)} r={6} fill={color.blaze} />
          </>
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, s.center]}>
        <Text style={[s.mono, { fontSize: 9.5 }]}>{label}</Text>
        <Text style={s.big}>{value == null ? '--' : value}</Text>
      </View>
    </View>
  );
}

/** Label and number over a strip of ticks. Orange marker and number when it is the target. */
export function Meter({
  label,
  value,
  target,
  count = 24,
  readout,
}: {
  label: string;
  value: number | null;
  target?: boolean;
  count?: number;
  /** Text on the right instead of the value, e.g. "5 / 15". */
  readout?: string;
}) {
  const on = value == null ? 0 : Math.round((value / 100) * count);
  return (
    <View style={{ gap: 5 }}>
      <View style={s.between}>
        <Text style={[s.mono, { fontSize: 10.5 }, target && { color: color.blaze }]} numberOfLines={1}>
          {label}
          {target ? ' / TARGET' : ''}
        </Text>
        <Text style={[s.mono, { fontSize: 10.5, color: target ? color.blaze : color.bone, fontFamily: font.monoBold }]}>
          {readout ?? (value == null ? '--' : value)}
        </Text>
      </View>
      <View style={s.ticks}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[s.tick, i < on && { backgroundColor: target ? color.blaze : color.bone }]} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  statusRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.blaze },
  mono: { fontFamily: font.mono, fontSize: 11, letterSpacing: 2, color: color.dim },
  center: { alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: font.monoBold, fontSize: 40, letterSpacing: -2, color: color.bone },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ticks: { flexDirection: 'row', gap: 2, height: 10 },
  tick: { flex: 1, backgroundColor: '#3A3835', borderRadius: 1 },
});
