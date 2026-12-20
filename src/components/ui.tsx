import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import Svg, { Path } from "react-native-svg";

import { color, font, radius, space } from "@/theme";

export function Arrow({ c = color.bg }: { c?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 12h15M13 6l6 6-6 6"
        stroke={c}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/* ---------- type ---------- */

type TProps = TextProps & { style?: StyleProp<TextStyle> };

/** Huge Anton headline, uppercase. size picks the scale. */
export function Head({
  size = "xl",
  style,
  ...p
}: TProps & { size?: "hero" | "xl" | "lg" | "md" | "sm" }) {
  return <Text {...p} style={[s.head, s[`head_${size}`], style]} />;
}

/** Mono label, e.g. "METIS AGON / PRACTICE". */
export function Label({ hot, style, ...p }: TProps & { hot?: boolean }) {
  return (
    <Text {...p} style={[s.label, hot && { color: color.blaze }, style]} />
  );
}

export function Body({
  dim,
  strong,
  big,
  style,
  ...p
}: TProps & { dim?: boolean; strong?: boolean; big?: boolean }) {
  return (
    <Text
      {...p}
      style={[
        s.body,
        big && s.bodyBig,
        strong && { fontFamily: font.bodySemi },
        dim && { color: color.dim },
        style,
      ]}
    />
  );
}

export function Quote({ children }: { children: ReactNode }) {
  return (
    <View style={s.quote}>
      <Body big>{children}</Body>
    </View>
  );
}

/* ---------- buttons ---------- */

type BtnProps = Omit<PressableProps, "children" | "style"> & {
  title: string;
  kind?: "go" | "ghost" | "key";
  selected?: boolean;
  sub?: string;
  style?: StyleProp<ViewStyle>;
};

/** "go" is the Blaze orange call to action; "ghost" is an outlined secondary; "key" is a selectable option. */
export function Button({
  title,
  kind = "go",
  selected,
  sub,
  style,
  disabled,
  onPress,
  ...p
}: BtnProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={(e) => {
        if (kind === "go")
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {},
          );
        else Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [
        s.btn,
        kind === "go" && s.go,
        kind === "ghost" && s.ghost,
        kind === "key" && s.key,
        selected && s.keyOn,
        pressed && { opacity: 0.75 },
        disabled && { opacity: 0.4 },
        style,
      ]}
      {...p}
    >
      {kind === "go" ? (
        <View style={s.goRow}>
          <Text style={s.goText} numberOfLines={1}>
            {title}
          </Text>
          <Arrow />
        </View>
      ) : (
        <Text
          style={[
            s.btnText,
            kind === "key" && { textAlign: "left" },
            selected && { color: color.blaze },
          ]}
        >
          {title}
        </Text>
      )}
      {sub ? <Text style={s.btnSub}>{sub}</Text> : null}
    </Pressable>
  );
}

/** A row of selectable keys. */
export function Segmented<T extends string | number>({
  items,
  value,
  onChange,
  columns = 3,
}: {
  items: readonly { id: T; name: string; hint?: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  columns?: number;
}) {
  return (
    <View style={s.seg}>
      {items.map((it) => (
        <Button
          key={String(it.id)}
          kind="key"
          title={it.name}
          sub={it.hint}
          selected={value === it.id}
          onPress={() => onChange(it.id)}
          style={{ flexBasis: `${100 / columns - 2}%`, flexGrow: 1 }}
        />
      ))}
    </View>
  );
}

/* ---------- surfaces ---------- */

export function Card({
  hot,
  children,
  style,
}: {
  hot?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.card, hot && { borderColor: color.blaze }, style]}>
      {children}
    </View>
  );
}

export function Rule() {
  return (
    <View
      style={{
        height: 1,
        backgroundColor: color.line,
        marginVertical: space.md,
      }}
    />
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <Text style={s.tag}>{children}</Text>;
}

/** Instrument-style tick bar. n is 0-100. Orange when it is a target. */
export function Ticks({
  n,
  target,
  count = 20,
}: {
  n: number;
  target?: boolean;
  count?: number;
}) {
  const on = Math.round(n / (100 / count));
  return (
    <View style={s.ticks} accessibilityLabel={`${n} out of 100`}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            s.tick,
            i < on && { backgroundColor: target ? color.blaze : color.bone },
          ]}
        />
      ))}
    </View>
  );
}

/** LED dot used on the nav keys and status lines. */
export function Led({ on }: { on?: boolean }) {
  return (
    <View
      style={[
        s.led,
        on && {
          backgroundColor: color.blaze,
          shadowColor: color.blaze,
          shadowOpacity: 0.9,
          shadowRadius: 6,
        },
      ]}
    />
  );
}

const s = StyleSheet.create({
  head: {
    fontFamily: font.head,
    color: color.bone,
    textTransform: "uppercase",
    includeFontPadding: false,
  },
  // Anton is a tall font (its natural line is 1.5x its size). A lineHeight
  // tighter than that clips the tops of the letters on iPhone, so headlines
  // keep their natural line and use negative margins to sit tight instead.
  head_hero: { fontSize: 72, marginVertical: -10 },
  head_xl: { fontSize: 54, marginVertical: -8 },
  head_lg: { fontSize: 40, marginVertical: -6 },
  head_md: { fontSize: 28, marginVertical: -4 },
  head_sm: { fontSize: 21, marginVertical: -3 },
  label: {
    fontFamily: font.mono,
    fontSize: 12,
    letterSpacing: 0.6,
    color: color.dim,
    textTransform: "uppercase",
  },
  body: {
    fontFamily: font.body,
    fontSize: 16,
    lineHeight: 23,
    color: color.bone,
  },
  bodyBig: { fontSize: 19, lineHeight: 27 },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: color.blaze,
    paddingLeft: space.md,
    marginVertical: space.sm,
  },
  btn: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.panel,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    justifyContent: "center",
  },
  go: {
    backgroundColor: color.blaze,
    borderColor: color.blaze,
    marginTop: space.lg,
    minHeight: 58,
    borderRadius: radius.md,
    borderBottomWidth: 4,
    borderBottomColor: "#B84300",
  },
  ghost: { backgroundColor: "transparent", marginTop: space.sm },
  key: { paddingVertical: space.sm },
  keyOn: { borderColor: color.blaze, backgroundColor: color.blazeDeep },
  goRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  goText: {
    flexShrink: 1,
    fontFamily: font.head,
    fontSize: 24,
    letterSpacing: 0.5,
    color: color.bg,
    textTransform: "uppercase",
  },
  btnText: {
    fontFamily: font.bodySemi,
    fontSize: 16,
    color: color.bone,
    textAlign: "center",
  },
  btnSub: {
    fontFamily: font.body,
    fontSize: 13,
    color: color.dim,
    marginTop: 2,
  },
  seg: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  card: {
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space.lg,
    marginTop: space.md,
  },
  tag: {
    fontFamily: font.mono,
    fontSize: 11,
    color: color.dim,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 6,
    marginBottom: 6,
    alignSelf: "flex-start",
  },
  ticks: { flexDirection: "row", gap: 2, marginTop: 6 },
  tick: { flex: 1, height: 10, backgroundColor: color.line },
  led: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.line },
});
