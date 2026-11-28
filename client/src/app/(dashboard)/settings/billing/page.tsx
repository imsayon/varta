import { BillingDashboard } from "@/features/billing/components/BillingDashboard"

export default async function BillingPage({
	searchParams,
}: {
	searchParams: Promise<{ plan?: string | string[] }>
}) {
	const { plan } = await searchParams
	const planId = Array.isArray(plan) ? plan[0] : plan
	return <BillingDashboard requestedPlanId={planId === "plus" || planId === "business" ? planId : null} />
}
