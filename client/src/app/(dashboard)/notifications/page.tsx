import { NotificationLog } from "@/features/notifications/components/NotificationLog"

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  return <NotificationLog key={status} initialStatus={status} />
}
