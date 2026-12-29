// The exercise editor's parts: a labelled field, chips, the kind's segments, steppers and switches.
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View, type TextStyle } from "react-native";
import { colors, typography } from "../../theme";

export const inputStyle: TextStyle = {
  backgroundColor: colors.card,
  color: colors.text,
  fontSize: 17,
  paddingHorizontal: 14,
  minHeight: 48,
  borderRadius: 12,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.line,
  paddingVertical: 13,
};

export function Field({ label, children, isGrowing = false }: { label: string; children: ReactNode; isGrowing?: boolean }) {
  return (
    <View testID={label} style={[{ gap: 8 }, isGrowing && { flex: 1 }]}>
      <Text style={typography.label}>{label}</Text>
      {children}
    </View>
  );
}

export function Chip({ label, isOn, onPress, isGrowing = false }: { label: string; isOn: boolean; onPress: () => void; isGrowing?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isOn }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[{ paddingHorizontal: 14, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center", backgroundColor: isOn ? colors.accent : colors.raised }, isGrowing && { flex: 1, paddingHorizontal: 2 }]}
    >
      <Text numberOfLines={1} style={{ color: isOn ? colors.onAccent : colors.text, fontSize: 16, fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A row to pick one of a list: its words, and a check when it is the one picked. */
export function Choice({ title, detail, isOn, onPress }: { title: string; detail?: string; isOn: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      accessibilityState={{ selected: isOn }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 50,
        paddingHorizontal: 14,
        paddingVertical: 8,
        backgroundColor: colors.card,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: isOn ? colors.accent : colors.line,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{title}</Text>
        {detail && <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{detail}</Text>}
      </View>
      {isOn && <SymbolView name="checkmark" size={18} tintColor={colors.accent} weight="bold" />}
    </Pressable>
  );
}

export function Segments<T extends string>({ options, chosen, onChoose }: { options: { key: T; label: string }[]; chosen: T; onChoose: (key: T) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: colors.raised, borderRadius: 22, padding: 3 }}>
      {options.map(({ key, label }) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected: key === chosen }}
          onPress={() => {
            Haptics.selectionAsync();
            onChoose(key);
          }}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: "auto", paddingHorizontal: 8, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: key === chosen ? colors.accent : "transparent" }}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: key === chosen ? colors.onAccent : colors.text, fontSize: 12, fontWeight: "800" }}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function StepButton({ symbol, label, onPress }: { symbol: "minus" | "plus"; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}
    >
      <SymbolView name={symbol} size={17} tintColor={colors.text} weight="bold" />
    </Pressable>
  );
}

/** − value +, as in Duration, Tempo and Speed; `name` names its value. */
export function Stepper({ name, value, unit, less, more, onLess, onMore }: { name: string; value: string; unit?: string; less: string; more: string; onLess: () => void; onMore: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.card, borderRadius: 16, padding: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
      <StepButton symbol="minus" label={less} onPress={onLess} />
      <Text testID={`${name} value`} style={typography.number(20)}>
        {value}
        {unit && <Text style={[typography.number(12), { color: colors.muted }]}> {unit}</Text>}
      </Text>
      <StepButton symbol="plus" label={more} onPress={onMore} />
    </View>
  );
}

export function Toggle({ label, isOn, onChange }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52, paddingHorizontal: 14 }}>
      <Text style={{ color: colors.text, fontSize: 16, flex: 1 }}>{label}</Text>
      <Switch accessibilityLabel={label} value={isOn} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.line }} />
    </View>
  );
}
