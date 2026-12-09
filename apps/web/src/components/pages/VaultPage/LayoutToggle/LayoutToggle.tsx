import { secure } from "business-logic-secure";
import { LayoutGrid, List } from "lucide-react";

import { Button, useToast } from "@/components/ui";

const LayoutToggle: React.FC<{ layout: "list" | "home" }> = ({ layout }) => {
	const { addToast } = useToast();
	const updateProfile = secure.user.useUpdateProfile({
		onError: (error) =>
			addToast({
				type: "error",
				title: "Layout not saved",
				message: error.message,
			}),
	});

	const nextLayout = layout === "list" ? "home" : "list";

	return (
		<Button
			variant="ghost"
			size="icon"
			aria-label={
				nextLayout === "home" ? "Show as home screen" : "Show as list"
			}
			className="size-8 rounded-lg text-muted-foreground"
			onClick={() =>
				updateProfile.mutate({ settings: { vaultLayout: nextLayout } })
			}
		>
			{nextLayout === "home" ? <LayoutGrid /> : <List />}
		</Button>
	);
};

export { LayoutToggle };
