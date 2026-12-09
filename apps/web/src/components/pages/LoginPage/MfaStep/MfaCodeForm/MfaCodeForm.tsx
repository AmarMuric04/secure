import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { CodeInput } from "@/components/shared/CodeInput";
import { FormError } from "@/components/shared/FormError";
import { Button, Input } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";

const MfaCodeForm: React.FC<{
	method: "totp" | "backup";
	isPending: boolean;
	errorMessage: string | undefined;
	onCodeChange: () => void;
	onSubmit: (code: string) => void;
}> = ({ method, isPending, errorMessage, onCodeChange, onSubmit }) => {
	const [code, setCode] = useState("");

	const isComplete = method === "totp" ? code.length === 6 : code.length >= 8;

	const handleCodeChange = (value: string) => {
		setCode(value);
		onCodeChange();
	};

	const handleBackupCodeChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		handleCodeChange(event.target.value.trim().toUpperCase());
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isComplete) {
			return;
		}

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
							onChange={handleCodeChange}
						/>
					) : (
						<Input
							autoComplete="one-time-code"
							aria-label="Backup code"
							placeholder="Backup code"
							className="h-12 text-center font-mono"
							value={code}
							onChange={handleBackupCodeChange}
						/>
					)}
				</motion.div>
			</AnimatePresence>

			<FormError message={errorMessage} />
			<Button
				type="submit"
				variant="ink"
				size="lg"
				className="h-11 w-full"
				disabled={!isComplete}
				isLoading={isPending}
			>
				Verify
			</Button>
		</form>
	);
};

export { MfaCodeForm };
