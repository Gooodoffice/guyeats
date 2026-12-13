import { notFound } from "next/navigation";
import { Site, type Section } from "../site";

const sections: Section[] = ["partnerships", "editorial-review", "work", "apply", "support"];

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  return <Site section={section as Section} />;
}
