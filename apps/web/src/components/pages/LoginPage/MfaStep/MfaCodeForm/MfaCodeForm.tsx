import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { CodeInput } from "@/components/shared/CodeInput";
import { Button, Input } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";

const MfaCodeForm: React.FC<{
	method: "totp" | "backup";
	isPending: boolean;
	onSubmit: (code: string) => void;
}> = ({ method, isPending, onSubmit }) => {
	const [code, setCode] = useState("");

	const isComplete = method === "totp" ? code.length === 6 : code.length >= 8;

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		onSubmit(code);
	};

	return (
		<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
			<AnimatePresence mode="wait" initial={false}>
				<motion.div
					key={method}
					initial={{ opacity: 0, y: 6 }}
					animate={{ opacity: 1, y: 0 }}
					exit={{ opacity: 0, y: -6 }}
					transition={{ duration: 0.2, ease: EASE_OUT }}
				>
					{method === "totp" ? (
						<CodeInput
							value={code}
							isDisabled={isPending}
							onChange={setCode}
						/>
					) : (
						<Input
							autoComplete="one-time-code"
							aria-label="Backup code"
							placeholder="Backup code"
							className="h-12 text-center font-mono"
							value={code}
							onChange={(event) =>
								setCode(event.target.value.trim().toUpperCase())
							}
						/>
					)}
				</motion.div>
			</AnimatePresence>

			<Button
				type="submit"
				variant="ink"
				size="lg"
				className="mt-2 h-11 w-full"
				disabled={!isComplete}
				isLoading={isPending}
			>
				Verify
			</Button>
		</form>
	);
};

export { MfaCodeForm };
