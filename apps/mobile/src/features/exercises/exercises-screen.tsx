// Home: the title and the round buttons of its header (Tuner, History and Account), a switch between EXERCISES and
// PROGRAMS, then the library grouped by kind in two-column tiles, each group with + NEW, or the programs.
import { exerciseKindNames, exerciseKinds, type Exercise, type ExerciseKind } from "@fretwork/shared";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { listExercises } from "../../api/client";
import { colors, typography } from "../../theme";
import { useSession } from "../auth/session";
import { ProgramsList } from "../programs/programs-list";
import { ExerciseTile } from "./exercise-tile";
import { newExerciseTitles } from "./exercise-text";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { RoundButton } from "../../components/round-button";
import { useLoaded } from "./use-loaded";
import { WideButton } from "../../components/wide-button";

type Side = "exercises" | "programs";

const sideNames: Record<Side, string> = { exercises: "Exercises", programs: "Programs" };

const openNew = (kind: ExerciseKind) => router.push({ pathname: "/edit-exercise", params: { kind } });

export function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const { state, signOut } = useSession();
  const [side, setSide] = useState<Side>("exercises");
  const showAccount = () =>
    Alert.alert("Signed in", state.status === "signedIn" ? state.email : "", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  return (
    <View testID="exercises-screen" style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 10, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text accessibilityRole="header" style={[typography.heading(34), { flex: 1 }]}>
            {sideNames[side]}
          </Text>
          <RoundButton symbol="tuningfork" label="Tuner" onPress={() => router.push("/tuner")} />
          <RoundButton symbol="clock" label="History" onPress={() => router.push("/history")} />
          <RoundButton symbol="person" label="Account" onPress={showAccount} />
        </View>
        <SideSwitch side={side} onChoose={setSide} />
      </View>
      {side === "exercises" ? <Library /> : <ProgramsList />}
    </View>
  );
}

function SideSwitch({ side, onChoose }: { side: Side; onChoose: (side: Side) => void }) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", borderRadius: 22, padding: 3, backgroundColor: colors.raised }}>
      {(["exercises", "programs"] as const).map((each) => {
        const isChosen = each === side;
        return (
          <Pressable
            key={each}
            accessibilityRole="tab"
            accessibilityState={{ selected: isChosen }}
            onPress={() => {
              Haptics.selectionAsync();
              onChoose(each);
            }}
            style={{ flex: 1, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: isChosen ? colors.accent : "transparent" }}
          >
            <Text style={{ color: isChosen ? colors.onAccent : colors.text, fontSize: 14, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>{sideNames[each]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Library() {
  const { loaded, retry } = useLoaded(listExercises, { isReloadedOnExerciseChanged: true });
  if (loaded.status === "loading") return <LoadingState />;
  if (loaded.status === "failed") return <ErrorState message={loaded.message} onRetry={retry} />;
  if (loaded.data.length === 0)
    return (
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <EmptyState title="Nothing to play yet" text="Make your first exercise: pick what kind it is." />
        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {exerciseKinds.map((kind) => (
            <WideButton key={kind} title={newExerciseTitles[kind]} tone="raised" symbol="plus" onPress={() => openNew(kind)} />
          ))}
        </View>
      </ScrollView>
    );
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 140, gap: 22 }}>
      {exerciseKinds.map((kind) => (
        <KindGroup key={kind} kind={kind} exercises={loaded.data.filter((exercise) => exercise.kind === kind)} />
      ))}
    </ScrollView>
  );
}

function KindGroup({ kind, exercises }: { kind: ExerciseKind; exercises: Exercise[] }) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - 40 - 12) / 2;
  const rows: Exercise[][] = [];
  for (let index = 0; index < exercises.length; index += 2) rows.push(exercises.slice(index, index + 2));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={[typography.label, { flex: 1 }]}>
          {exerciseKindNames[kind]} · {exercises.length}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={newExerciseTitles[kind]}
          hitSlop={10}
          onPress={() => openNew(kind)}
          style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
        >
          <SymbolView name="plus" size={14} tintColor={colors.accent} weight="bold" />
          <Text style={[typography.label, { color: colors.accent }]}>New</Text>
        </Pressable>
      </View>
      {rows.map((row) => (
        <View key={row[0]!.id} testID="tile-row" style={{ flexDirection: "row", gap: 12 }}>
          {row.map((exercise) => (
            <ExerciseTile key={exercise.id} exercise={exercise} width={tileWidth} />
          ))}
        </View>
      ))}
    </View>
  );
}
