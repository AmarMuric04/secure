import { Archive, KeyRound, LogOut, TriangleAlert } from "lucide-react";

import { BreachCheckNote } from "@/components/shared/BreachCheckNote";
import { cn } from "@/lib/utils";

const ChangeMasterPasswordNotes: React.FC<{ isSignInPassword: boolean }> = ({
	isSignInPassword,
}) => {
	const notes = [
		{
			icon: KeyRound,
			text: "Your vault gets a brand-new key, and every entry is re-encrypted with it in the background.",
			isWarning: false,
		},
		{
			icon: LogOut,
			text: isSignInPassword
				? "The old password stops working right away, for unlocking and for signing in. Other devices are signed out."
				: "The old password stops working right away for unlocking. Other devices are signed out.",
			isWarning: false,
		},
		{
			icon: Archive,
			text: "Backups you exported earlier still open with the password they were made with.",
			isWarning: false,
		},
		{
			icon: TriangleAlert,
			text: "Nobody can recover the new password if you forget it, not even us.",
			isWarning: true,
		},
	];

	return (
		<div className="flex flex-col gap-5 rounded-lg bg-muted/60 p-4">
			<p className="text-xs font-medium text-subtle">What happens</p>

			<ul className="flex flex-col gap-3.5">
				{notes.map((note) => (
					<li
						key={note.text}
						className={cn(
							"flex gap-2.5 text-[13px] leading-relaxed",
							note.isWarning
								? "text-warning"
								: "text-muted-foreground",
						)}
					>
						<note.icon className="mt-0.5 size-4 shrink-0" />
						{note.text}
					</li>
				))}
			</ul>

			<BreachCheckNote className="mt-auto border-t border-border pt-4" />
		</div>
	);
};

export { ChangeMasterPasswordNotes };
