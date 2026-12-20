// The form dial: seven arcs, one per stage of the Metis method, with
// instrument ticks. The weakest stage glows Blaze orange.
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { STAGES, type StageKey } from '@/content/playbook';
import { color, font } from '@/theme';

const C = 160;
const R = 118;
const GAP = 5;

const pt = (rad: number, deg: number) => [C + rad * Math.cos((deg * Math.PI) / 180), C + rad * Math.sin((deg * Math.PI) / 180)];
const arc = (rad: number, a: number, b: number) => {
  const [x0, y0] = pt(rad, a);
  const [x1, y1] = pt(rad, b);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${rad} ${rad} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

export function FormDial({
  values,
  weakest,
  form,
  caption,
}: {
  values: Record<StageKey, number | null>;
  weakest: StageKey | null;
  form: number | null;
  caption: string;
}) {
  const n = STAGES.length;
  return (
    <View style={s.wrap} accessible accessibilityLabel={`Form ${form ?? 'not scored yet'}`}>
      <Svg viewBox="-20 -20 360 360" width="100%" height="100%">
        {STAGES.map((st, i) => {
          const a0 = -90 + (i * 360) / n + GAP / 2;
          const a1 = -90 + ((i + 1) * 360) / n - GAP / 2;
          const v = values[st.key];
          const hot = (weakest === st.key || (v != null && v < 50)) && v != null;
          const mid = (a0 + a1) / 2;
          const [lx, ly] = pt(R + 30, mid);
          return (
            <G key={st.key}>
              <Path d={arc(R, a0, a1)} stroke={color.line} strokeWidth={22} fill="none" />
              {v ? (
                <Path d={arc(R, a0, a0 + ((a1 - a0) * v) / 100)} stroke={hot ? color.blaze : color.bone} strokeWidth={22} fill="none" />
              ) : null}
              {Array.from({ length: 11 }, (_, k) => {
                const t = a0 + ((a1 - a0) * k) / 10;
                const [x1, y1] = pt(R - 17, t);
                const [x2, y2] = pt(R - (k % 5 ? 21 : 25), t);
                return <Line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color.tick} strokeWidth={1} />;
              })}
              <SvgText
                x={lx}
                y={ly + 4}
                textAnchor="middle"
                fontFamily={font.mono}
                fontSize={10}
                fill={weakest === st.key ? color.blaze : color.dim}>
                {st.name.toUpperCase()}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View style={s.mid} pointerEvents="none">
        <Text style={s.label}>FORM</Text>
        <Text style={s.big}>{form ?? '--'}</Text>
        <Text style={s.label}>{caption}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 360, aspectRatio: 1, alignSelf: 'center', marginTop: 8 },
  mid: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.mono, fontSize: 12, color: color.dim, letterSpacing: 0.6 },
  big: { fontFamily: font.head, fontSize: 72, marginVertical: -8, color: color.bone },
});
