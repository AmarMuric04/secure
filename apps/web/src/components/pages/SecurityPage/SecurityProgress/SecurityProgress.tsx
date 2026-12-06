import { motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

const SecurityProgress: React.FC<{
	healthyPercentage: number | undefined;
	isClear: boolean;
}> = ({ healthyPercentage, isClear }) => {
	return (
		<div className="-mt-1 h-2 overflow-hidden rounded-full bg-accent">
			{healthyPercentage !== undefined && (
				<motion.div
					initial={{ width: 0 }}
					animate={{ width: `${healthyPercentage}%` }}
					transition={{ duration: 0.9, ease: EASE_OUT }}
					className={cn(
						"h-full rounded-full",
						isClear ? "bg-success" : "bg-foreground",
					)}
				/>
			)}
		</div>
	);
};

export { SecurityProgress };
