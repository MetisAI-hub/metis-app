// Bottom bar styled as hardware keys with an LED, from the approved design.
// v1 ships four keys: HOME, AGON, LADDER, BOOK. LIVE and REVIEW come after launch.
import { Redirect } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Led } from '@/components/ui';
import { useStore } from '@/lib/store';
import { color, font } from '@/theme';

const LABELS: Record<string, string> = { index: 'HOME', agon: 'AGON', ladder: 'LADDER', book: 'BOOK' };

function KeyBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[s.bar, { paddingBottom: 8 + insets.bottom }]}>
      <View style={s.row}>
        {state.routes.map((r, i) => {
          const on = state.index === i;
          return (
            <Pressable
              key={r.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={LABELS[r.name]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                if (!on) navigateToTab(r.key);
              }}
              style={({ pressed }) => [s.key, on && s.keyOn, pressed && { opacity: 0.7 }]}>
              <Led on={on} />
              <Text style={[s.txt, on && { color: color.bone }]}>{LABELS[r.name] ?? r.name.toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { state } = useStore();
  if (!state.profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      tabBar={(p) => <KeyBar {...p} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="agon" />
      <Tabs.Screen name="ladder" />
      <Tabs.Screen name="book" />
    </Tabs>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: '#0A0A0AF2', borderTopWidth: 1, borderTopColor: color.line, paddingTop: 8, paddingHorizontal: 10 },
  row: { flexDirection: 'row', gap: 6, width: '100%', maxWidth: 520, alignSelf: 'center' },
  key: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 4,
    backgroundColor: color.panel,
  },
  keyOn: { borderColor: color.bone },
  txt: { fontFamily: font.monoBold, fontSize: 12, color: color.dim, letterSpacing: 1 },
});
