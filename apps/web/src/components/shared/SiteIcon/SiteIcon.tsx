import { secure, toFaviconUrls } from "business-logic-secure";
import { useState } from "react";

import { cn } from "@/lib/utils";

const PLACEHOLDER_ICON_WIDTH = 16;
const FILL_ICON_WIDTH = 48;

const toLetter = (title: string) =>
	(title.trim().charAt(0) || "?").toUpperCase();

const SiteIcon: React.FC<{
	title: string;
	url?: string;
	imageClassName: string;
	fillImageClassName?: string;
	backdropClassName?: string;
}> = ({
	title,
	url,
	imageClassName,
	fillImageClassName,
	backdropClassName,
}) => {
	const { data: user } = secure.auth.useSession();

	const [failedUrls, setFailedUrls] = useState<string[]>([]);
	const [loaded, setLoaded] = useState<{
		url: string;
		isLarge: boolean;
	} | null>(null);
	const [previousTitle, setPreviousTitle] = useState(title);
	const [hasLetterChanged, setHasLetterChanged] = useState(false);

	const candidates = user?.settings.showFavicons ? toFaviconUrls(url) : [];
	const currentUrl = candidates.find(
		(candidate) => !failedUrls.includes(candidate),
	);
	const isLoaded = !!currentUrl && loaded?.url === currentUrl;
	const isFilled = isLoaded && !!loaded?.isLarge && !!fillImageClassName;
	const letter = toLetter(title);

	if (title !== previousTitle) {
		setPreviousTitle(title);
		setHasLetterChanged(
			hasLetterChanged || letter !== toLetter(previousTitle),
		);
	}

	const handleFailure = (failedUrl: string) => {
		setFailedUrls((current) => [...current, failedUrl]);
	};

	const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
		if (!currentUrl) {
			return;
		}

		const { naturalWidth } = event.currentTarget;

		if (naturalWidth <= PLACEHOLDER_ICON_WIDTH) {
			handleFailure(currentUrl);

			return;
		}

		setLoaded({
			url: currentUrl,
			isLarge: naturalWidth >= FILL_ICON_WIDTH,
		});
	};

	return (
		<>
			{isLoaded && backdropClassName && (
				<img
					src={currentUrl}
					alt=""
					aria-hidden
					referrerPolicy="no-referrer"
					className={backdropClassName}
				/>
			)}
			{currentUrl && (
				<img
					key={currentUrl}
					src={currentUrl}
					alt=""
					referrerPolicy="no-referrer"
					className={cn(
						isFilled ? fillImageClassName : imageClassName,
						isLoaded
							? "motion-safe:animate-[fade-in_0.2s_ease-out]"
							: "hidden",
					)}
					onLoad={handleLoad}
					onError={() => handleFailure(currentUrl)}
				/>
			)}
			{!isLoaded && (
				<span
					key={letter}
					className={cn(
						hasLetterChanged &&
							"motion-safe:animate-[dial-dot-in_0.3s_var(--ease-pop)]",
					)}
				>
					{letter}
				</span>
			)}
		</>
	);
};

export { SiteIcon };
