import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  const source = await readFile(
    path.join(process.cwd(), "src/app/landing.html"),
    "utf8",
  );
  const apiOrigin = process.env.NEXT_PUBLIC_API_URL
    ? new URL(process.env.NEXT_PUBLIC_API_URL).origin
    : "";
  const html = source.replace(
    '<meta name="varta-api-origin" content="" />',
    `<meta name="varta-api-origin" content="${apiOrigin.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}" />`,
  );
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
