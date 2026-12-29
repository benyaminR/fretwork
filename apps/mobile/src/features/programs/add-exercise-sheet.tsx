// The sheet of Add exercise: a chip per kind makes a new exercise of that kind, and the library, by kind, with + on
// each exercise to add it (again and again, if wanted). Done closes it.
import { exerciseKindNames, exerciseKinds, type Exercise, type ExerciseKind } from "@fretwork/shared";
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { RoundButton } from "../../components/round-button";
import { colors, typography } from "../../theme";
import { newExerciseTitles } from "../exercises/exercise-text";

export function AddExerciseSheet({
  isOpen,
  library,
  onClose,
  onAdd,
  onNew,
}: {
  isOpen: boolean;
  library: Exercise[];
  onClose: () => void;
  onAdd: (exercise: Exercise) => void;
  onNew: (kind: ExerciseKind) => void;
}) {
  const [lastAddedId, setLastAddedId] = useState<number>();
  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        <View style={{ flexDirection: "row", alignItems: "center", padding: 16, paddingTop: 18 }}>
          <Text accessibilityRole="header" style={[typography.heading(22), { flex: 1 }]}>
            Add exercise
          </Text>
          <RoundButton symbol="checkmark" label="Done" tone="accent" size={40} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60, gap: 18 }}>
          <View style={{ gap: 10 }}>
            <Text style={typography.label}>New exercise</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {exerciseKinds.map((kind) => (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityLabel={newExerciseTitles[kind]}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onNew(kind);
                  }}
                  style={{ flexGrow: 1, flexDirection: "row", gap: 6, paddingHorizontal: 14, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}
                >
                  <SymbolView name="plus" size={13} tintColor={colors.accent} weight="bold" />
                  <Text numberOfLines={1} style={{ color: colors.text, fontSize: 15, fontWeight: "700" }}>
                    {exerciseKindNames[kind]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {exerciseKinds.map((kind) => {
            const ofKind = library.filter((exercise) => exercise.kind === kind);
            if (ofKind.length === 0) return null;
            return (
              <View key={kind} style={{ gap: 2 }}>
                <Text style={[typography.label, { paddingBottom: 6 }]}>{exerciseKindNames[kind]}</Text>
                {ofKind.map((exercise) => (
                  <Pressable
                    key={exercise.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${exercise.name}`}
                    onPress={() => {
                      setLastAddedId(exercise.id);
                      onAdd(exercise);
                    }}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingVertical: 10, borderBottomWidth: 0.5, borderColor: colors.line, opacity: pressed ? 0.7 : 1 })}
                  >
                    <Text numberOfLines={1} style={[typography.body, { flex: 1 }]}>
                      {exercise.name}
                    </Text>
                    <SymbolView name={lastAddedId === exercise.id ? "checkmark.circle.fill" : "plus.circle.fill"} size={22} tintColor={colors.accent} />
                  </Pressable>
                ))}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
