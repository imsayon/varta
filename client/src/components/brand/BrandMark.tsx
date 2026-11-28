interface BrandMarkProps {
	className?: string
}

export function BrandMark({ className }: BrandMarkProps) {
	return (
		<svg
			className={className}
			viewBox="0 0 64 64"
			aria-hidden="true"
		>
			<use href="/landing/varta.svg#mark" />
		</svg>
	)
}
