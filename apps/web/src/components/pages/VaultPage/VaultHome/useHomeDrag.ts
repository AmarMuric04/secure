import {
	closestCenter,
	type CollisionDetection,
	type DragEndEvent,
	type DragOverEvent,
	type DragStartEvent,
	KeyboardSensor,
	MouseSensor,
	pointerWithin,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";

const ARM_DELAY_MS = 400;
const CLICK_GUARD_MS = 250;
const KEYBOARD_CODES = {
	start: ["Space"],
	cancel: ["Escape"],
	end: ["Space", "Enter"],
};

const detectCollisions: CollisionDetection = (args) =>
	args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

const useHomeDrag = ({
	onDrop,
}: {
	onDrop: (drop: {
		activeId: string;
		overId: string;
		isArmed: boolean;
	}) => void;
}) => {
	const sensors = useSensors(
		useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
		useSensor(TouchSensor, {
			activationConstraint: { delay: 250, tolerance: 8 },
		}),
		useSensor(KeyboardSensor, { keyboardCodes: KEYBOARD_CODES }),
	);

	const [activeId, setActiveId] = useState<string | null>(null);
	const [armedId, setArmedId] = useState<string | null>(null);
	const armTimerRef = useRef<number | undefined>(undefined);
	const endedAtRef = useRef(0);

	useEffect(() => () => window.clearTimeout(armTimerRef.current), []);

	const reset = () => {
		window.clearTimeout(armTimerRef.current);
		setActiveId(null);
		setArmedId(null);
		endedAtRef.current = Date.now();
	};

	const handleDragStart = ({ active }: DragStartEvent) => {
		setActiveId(String(active.id));
	};

	const handleDragOver = ({ active, over }: DragOverEvent) => {
		window.clearTimeout(armTimerRef.current);
		setArmedId(null);

		const overId = over ? String(over.id) : null;

		if (!overId || overId === active.id || !overId.startsWith("entry:")) {
			return;
		}

		armTimerRef.current = window.setTimeout(
			() => setArmedId(overId),
			ARM_DELAY_MS,
		);
	};

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		const overId = over ? String(over.id) : null;

		if (overId && overId !== active.id) {
			onDrop({
				activeId: String(active.id),
				overId,
				isArmed: overId === armedId,
			});
		}

		reset();
	};

	const wasJustDragged = () =>
		Date.now() - endedAtRef.current < CLICK_GUARD_MS;

	return {
		sensors,
		collisionDetection: detectCollisions,
		activeId,
		armedId,
		handleDragStart,
		handleDragOver,
		handleDragEnd,
		handleDragCancel: reset,
		wasJustDragged,
	};
};

export { useHomeDrag };
