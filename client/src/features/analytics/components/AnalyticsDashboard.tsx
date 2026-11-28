"use client"

import Link from "next/link"
import { useState, useEffect, useCallback } from "react"
import { Activity, AlertCircle, CheckCircle, TrendingUp } from "lucide-react"
import { apiClient } from "@/shared/api/api"
import { useAuth } from "@/shared/auth/auth-context"
import type {
	IAnalyticsChannel,
	IAnalyticsOverview,
	IAnalyticsTimelinePoint,
} from "@/shared/types/domain"
import styles from "./AnalyticsDashboard.module.css"

export function AnalyticsDashboard() {
	const { workspace } = useAuth()
	const [timeRange, setTimeRange] = useState("30d")
	const [loading, setLoading] = useState(true)
	const [overview, setOverview] = useState<IAnalyticsOverview | null>(null)
	const [channels, setChannels] = useState<IAnalyticsChannel[]>([])
	const [timeline, setTimeline] = useState<IAnalyticsTimelinePoint[]>([])
	const [error, setError] = useState<string | null>(null)

	const fetchAnalytics = useCallback(async () => {
		if (!workspace) return
		setLoading(true)
		setError(null)

		const [overviewRes, channelRes, timelineRes] = await Promise.all([
			apiClient.get<IAnalyticsOverview>(
				`/api/v1/workspaces/${workspace.id}/analytics/overview?timeRange=${timeRange}`,
			),
			apiClient.get<IAnalyticsChannel[]>(
				`/api/v1/workspaces/${workspace.id}/analytics/channel-breakdown?timeRange=${timeRange}`,
			),
			apiClient.get<IAnalyticsTimelinePoint[]>(
				`/api/v1/workspaces/${workspace.id}/analytics/delivery-timeline?timeRange=${timeRange}`,
			),
		])

		if (overviewRes.success && overviewRes.data) setOverview(overviewRes.data)
		if (channelRes.success && channelRes.data) setChannels(channelRes.data)
		if (timelineRes.success && timelineRes.data) setTimeline(timelineRes.data)
		if (!overviewRes.success) {
			setError(overviewRes.error?.message || "Could not load delivery metrics.")
		}
		setLoading(false)
	}, [workspace, timeRange])

	useEffect(() => {
		const timer = window.setTimeout(() => void fetchAnalytics(), 0)
		return () => window.clearTimeout(timer)
	}, [fetchAnalytics])

	const totalSent = overview?.totalSent ?? 0
	const deliveryRate = overview?.deliveryRate != null
		&& (overview.delivered > 0 || overview.failed > 0)
		? `${(overview.deliveryRate * 100).toFixed(1)}%`
		: "—"
	const failures = overview?.failed ?? 0
	const peak = Math.max(1, ...timeline.map(({ sent }) => sent))
	const totalChannelSent = channels.reduce((total, channel) => total + channel.sent, 0)

	const statCards = [
		{ label: "Channel deliveries attempted", value: totalSent.toLocaleString(), icon: Activity, note: "Each channel is counted once per notification" },
		{ label: "Delivery success rate", value: deliveryRate, icon: TrendingUp, note: "Successes as a share of recorded outcomes" },
		{ label: "Successful deliveries", value: (overview?.delivered ?? 0).toLocaleString(), icon: CheckCircle, note: "Accepted by the provider or stored in-app" },
		{ label: "Failed deliveries", value: failures.toLocaleString(), icon: AlertCircle, note: "Failed attempts with no recorded success in this range" },
	]

	return (
		<div className={styles.page}>
			<details className={styles.guide}>
				<summary>Send your first notification</summary>
				<p>Choose a workspace in the sidebar, then set up an in-app notification.</p>
				<ol>
					<li><Link href="/subscribers">Add a subscriber</Link> with an external ID you control.</li>
					<li><Link href="/templates">Create an in-app template</Link> with a title and body.</li>
					<li><Link href="/rules">Add a rule</Link> to select channels using subscriber attributes.</li>
					<li><Link href="/studio">Review and send in Studio</Link>, or set a schedule.</li>
					<li><Link href="/notifications">Check the delivery result</Link> in Notifications.</li>
				</ol>
				<p>Configure email or signed webhooks in <Link href="/settings">Settings</Link> first. Templates use their current content when a delivery runs.</p>
				<p>AI rule proposals are optional. {workspace?.role === "OWNER" ? <Link href="/settings/billing">Billing</Link> : "Owner billing"} shows usage and plan options.</p>
			</details>

			<header className={styles.header}>
				<div>
					<h1 className={styles.title}>Delivery overview</h1>
					<p className={styles.subtitle}>See what reached each channel and what needs attention.</p>
				</div>
				<div className={styles.rangeGroup} role="group" aria-label="Analytics time range">
					{["7d", "30d", "90d"].map((range) => (
						<button
							key={range}
							type="button"
							className={`${styles.rangeButton} ${timeRange === range ? styles.rangeButtonActive : ""}`}
							aria-pressed={timeRange === range}
							onClick={() => setTimeRange(range)}
						>
							{range}
						</button>
					))}
				</div>
			</header>

			{error && <div className={styles.error} role="alert">{error}</div>}
			{!loading && !error && failures > 0 && (
				<Link href="/notifications?status=FAILED" className={styles.attention}>
					<AlertCircle size={17} aria-hidden="true" />
					<span><strong>{failures.toLocaleString()} failed channel {failures === 1 ? "delivery" : "deliveries"}</strong><br />View failed notifications. For mixed outcomes, use the Partial filter in Notifications.</span>
					<span aria-hidden="true">↗</span>
				</Link>
			)}

			<div className={styles.statsGrid}>
				{statCards.map((card) => {
					const Icon = card.icon
					return (
						<section className={styles.stat} key={card.label}>
							<div className={styles.statLabel}><Icon size={16} aria-hidden="true" />{card.label}</div>
							<div className={styles.statValue}>{loading ? "…" : card.value}</div>
							<p className={styles.statNote}>{card.note}</p>
						</section>
					)
				})}
			</div>

			<div className={styles.chartsGrid}>
				<section className={styles.chartCard} aria-labelledby="channel-breakdown-title">
					<h2 id="channel-breakdown-title" className={styles.chartTitle}>Channel breakdown</h2>
					{loading ? <p className={styles.muted}>Loading channel activity…</p> : channels.length === 0 ? <p className={styles.muted}>No channel attempts in this date range.</p> : (
						<div className={styles.channelList}>
							{channels.map((channel) => {
								const percentage = totalChannelSent > 0 ? (channel.sent / totalChannelSent) * 100 : 0
								return (
									<div className={styles.channelRow} key={channel.channel}>
										<div className={styles.channelMeta}><span>{channel.channel}</span><span>{percentage.toFixed(1)}% ({channel.sent.toLocaleString()})</span></div>
										<div className={styles.barTrack}><div className={styles.barFill} style={{ width: `${percentage}%` }} /></div>
									</div>
								)
							})}
						</div>
					)}
				</section>

				<section className={styles.chartCard} aria-labelledby="delivery-timeline-title">
					<h2 id="delivery-timeline-title" className={styles.chartTitle}>Delivery timeline</h2>
					{loading ? <p className={styles.muted}>Loading delivery timeline…</p> : timeline.length === 0 ? <p className={styles.muted}>No deliveries attempted in this date range.</p> : (
						<>
						<div className={styles.timelineChart} aria-hidden="true">
							{timeline.map((item) => (
								<div key={item.timestamp} style={{ height: `${item.sent / peak * 100}%` }} title={`${new Date(item.timestamp).toLocaleDateString()}: ${item.sent}`}/>
							))}
						</div>
						<div className={styles.timeline}>
							{timeline.map((item) => (
								<div className={styles.timelineRow} key={item.timestamp}>
									<span>{new Date(item.timestamp).toLocaleDateString()}</span>
									<strong>{item.sent.toLocaleString()} attempted</strong>
								</div>
							))}
						</div>
						</>
					)}
				</section>
			</div>
		</div>
	)
}
