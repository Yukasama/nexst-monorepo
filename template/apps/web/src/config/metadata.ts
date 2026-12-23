import type { Metadata } from "next";
import { env } from "@/env";

export const SITE_NAME = "Nexst";

const description = "Built with the Nexst monorepo template.";

export const METADATA = {
  description,
  metadataBase: new URL(env.NEXT_PUBLIC_HOST_URL),
  openGraph: { description, title: SITE_NAME },
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
} satisfies Metadata;
