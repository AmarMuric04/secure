import { motion, useReducedMotion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";

const TileSlot: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const isReducedMotion = useReducedMotion();

	return (
		<motion.div
			layout={isReducedMotion ? false : "position"}
			transition={{ duration: 0.28, ease: EASE_OUT }}
		>
			{children}
		</motion.div>
	);
};

export { TileSlot };
