import { ArrowDownToLine, Dices, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { PasswordGenerator } from "@/components/shared/PasswordGenerator";
import { Button } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";

const GeneratorPanel: React.FC<{
	isOpen: boolean;
	onGenerate: (value: string) => void;
	onClose: () => void;
}> = ({ isOpen, onGenerate, onClose }) => {
	const renderUseButton = (value: string | null) => (
		<Button
			type="button"
			size="sm"
			disabled={!value}
			onClick={() => value && onGenerate(value)}
		>
			<ArrowDownToLine />
			Use password
		</Button>
	);

	return (
		<AnimatePresence initial={false}>
			{isOpen && (
				<motion.section
					aria-label="Password generator"
					initial={{ opacity: 0, height: 0 }}
					animate={{ opacity: 1, height: "auto" }}
					exit={{ opacity: 0, height: 0 }}
					transition={{ duration: 0.32, ease: EASE_OUT }}
					className="overflow-hidden"
				>
					<div className="mt-3 rounded-xl p-3 ring-1 ring-border">
						<div className="mb-3 flex items-center justify-between pl-1">
							<h2 className="flex items-center gap-1.5 text-[13px] font-medium">
								<Dices className="size-3.5 text-subtle" />
								Generator
							</h2>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Close generator"
								onClick={onClose}
							>
								<X />
							</Button>
						</div>
						<PasswordGenerator renderAction={renderUseButton} />
					</div>
				</motion.section>
			)}
		</AnimatePresence>
	);
};

export { GeneratorPanel };
