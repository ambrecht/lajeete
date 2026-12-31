/** Keep project/renderer asset identifiers canonical; add the static host mount point
 * only at browser request boundaries. Next.js applies basePath to Link internally. */
export function demoAssetUrl(canonical: string): string {
  return `${process.env.NEXT_PUBLIC_PM_BASE_PATH ?? ""}${canonical}`;
}
