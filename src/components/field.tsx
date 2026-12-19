import { StyleSheet, TextInput, View } from 'react-native';

import { Body } from '@/components/ui';
import { color, font, radius, space } from '@/theme';

export function Q({ children }: { children: string }) {
  return <Body strong style={{ marginTop: space.xl, marginBottom: space.sm }}>{children}</Body>;
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View>
      <Q>{label}</Q>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.dim}
        multiline={multiline}
        accessibilityLabel={label}
        style={[s.input, multiline && { minHeight: 96, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  input: {
    fontFamily: font.body,
    fontSize: 16,
    color: color.bone,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.sm,
    padding: space.md,
  },
});
