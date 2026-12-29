// The program's list: drag a row by its handle to move it, swipe a row left to show Remove. Every row is as tall, so
// that a drag knows where it lands.
import * as Haptics from "expo-haptics";
import { useState, type ReactNode } from "react";
import { Animated, Pressable, Text, View, type GestureResponderEvent, type GestureResponderHandlers } from "react-native";
import { colors } from "../../theme";
import { dropIndex } from "./drop-index";

const removeWidth = 96;

export function SortableList<T>({
  items,
  keyOf,
  rowHeight,
  gap,
  renderRow,
  onMove,
  onRemove,
}: {
  items: readonly T[];
  keyOf: (item: T, index: number) => string;
  rowHeight: number;
  gap: number;
  /** Spread `handle` on the view the row is dragged by. */
  renderRow: (item: T, index: number, handle: GestureResponderHandlers, isDragging: boolean) => ReactNode;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <View style={{ gap }}>
      {items.map((item, index) => (
        <Row key={keyOf(item, index)} index={index} count={items.length} step={rowHeight + gap} height={rowHeight} onMove={onMove} onRemove={onRemove}>
          {(handle, isDragging) => renderRow(item, index, handle, isDragging)}
        </Row>
      ))}
    </View>
  );
}

function Row({
  index,
  count,
  step,
  height,
  onMove,
  onRemove,
  children,
}: {
  index: number;
  count: number;
  step: number;
  height: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  children: (handle: GestureResponderHandlers, isDragging: boolean) => ReactNode;
}) {
  const [dragY] = useState(() => new Animated.Value(0));
  const [swipeX] = useState(() => new Animated.Value(0));
  const [isDragging, setIsDragging] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  // Where the finger came down: the drag and the swipe are measured from it.
  const [touchStart, setTouchStart] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState(0);

  const endDrag = () => {
    setIsDragging(false);
    dragY.setValue(0);
  };
  const handle: GestureResponderHandlers = {
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (event: GestureResponderEvent) => {
      setDragStart(event.nativeEvent.pageY);
      setIsDragging(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    onResponderMove: (event: GestureResponderEvent) => dragY.setValue(event.nativeEvent.pageY - dragStart),
    onResponderRelease: (event: GestureResponderEvent) => {
      const to = dropIndex({ from: index, count, movedBy: event.nativeEvent.pageY - dragStart, step });
      endDrag();
      if (to === index) return;
      Haptics.selectionAsync();
      onMove(index, to);
    },
    onResponderTerminate: endDrag,
  };

  const swipedBy = (event: GestureResponderEvent) => event.nativeEvent.pageX - touchStart.x + (isOpen ? -removeWidth : 0);
  const swipe: GestureResponderHandlers = {
    onMoveShouldSetResponder: (event: GestureResponderEvent) => {
      const dx = event.nativeEvent.pageX - touchStart.x;
      const dy = event.nativeEvent.pageY - touchStart.y;
      return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5;
    },
    onResponderMove: (event: GestureResponderEvent) => swipeX.setValue(Math.min(0, swipedBy(event))),
    onResponderRelease: (event: GestureResponderEvent) => {
      const isOpening = swipedBy(event) < -removeWidth / 2;
      setIsOpen(isOpening);
      Animated.spring(swipeX, { toValue: isOpening ? -removeWidth : 0, useNativeDriver: true, bounciness: 4 }).start();
    },
  };

  const move = (to: number) => to >= 0 && to < count && onMove(index, to);
  return (
    <Animated.View style={{ height, zIndex: isDragging ? 10 : 0, transform: [{ translateY: dragY }] }}>
      {isOpen && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove"
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            onRemove(index);
          }}
          style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: removeWidth - 8, borderRadius: 16, backgroundColor: colors.bad, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 15 }}>Remove</Text>
        </Pressable>
      )}
      <Animated.View
        testID={`program-row-${index + 1}`}
        onTouchStart={(event) => {
          setTouchStart({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
        }}
        {...swipe}
        accessibilityActions={[
          { name: "moveUp", label: "Move up" },
          { name: "moveDown", label: "Move down" },
          { name: "remove", label: "Remove" },
        ]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "moveUp") move(index - 1);
          if (nativeEvent.actionName === "moveDown") move(index + 1);
          if (nativeEvent.actionName === "remove") onRemove(index);
        }}
        style={{ flex: 1, transform: [{ translateX: swipeX }], opacity: isDragging ? 0.92 : 1 }}
      >
        {children(handle, isDragging)}
      </Animated.View>
    </Animated.View>
  );
}
