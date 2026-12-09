import { toChangePasswordLink } from "business-logic-secure";
import { ExternalLink } from "lucide-react";

import { Button } from "@/components/ui";

const ChangePasswordLink: React.FC<{ url: string | undefined }> = ({ url }) => {
	const link = toChangePasswordLink(url);

	if (!link) {
		return null;
	}

	return (
		<Button asChild variant="outline" size="sm" className="mt-3 max-w-full">
			<a
				href={link.href}
				target="_blank"
				rel="noopener noreferrer"
				aria-label={`Change password on ${link.hostname} (opens in a new tab)`}
			>
				<span className="truncate">
					Change password on {link.hostname}
				</span>
				<ExternalLink className="size-3.5" />
			</a>
		</Button>
	);
};

export { ChangePasswordLink };
