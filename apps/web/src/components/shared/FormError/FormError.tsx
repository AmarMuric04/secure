import { AlertCircle } from "lucide-react";

import { cn } from "@/lib/utils";

const FormError: React.FC<{
	message: string | null | undefined;
	hint?: string | null;
	className?: string;
}> = ({ message, hint, className }) => {
	return (
		<div role="alert" className={cn("min-h-10 text-sm", className)}>
			{!message && hint && <p className="text-subtle">{hint}</p>}
			{message && (
				<p
					key={message}
					className="flex items-start gap-2 text-destructive motion-safe:animate-[hint-in_0.25s_var(--ease-out-quint)]"
				>
					<AlertCircle className="mt-0.5 size-4 shrink-0" />
					{message}
				</p>
			)}
		</div>
	);
};

export { FormError };
