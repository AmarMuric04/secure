import { ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

const BreachCheckNote: React.FC<{ className?: string }> = ({ className }) => {
	return (
		<p
			className={cn(
				"flex gap-2 text-xs leading-relaxed text-subtle",
				className,
			)}
		>
			<ShieldCheck className="mt-px size-3.5 shrink-0" />
			<span>
				We first check it against passwords leaked in data breaches.
				Only the first 5 characters of its SHA-1 hash leave this device,
				never the password.
			</span>
		</p>
	);
};

export { BreachCheckNote };
