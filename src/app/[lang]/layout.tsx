/* eslint-disable @typescript-eslint/no-explicit-any */
import { PrismicPreview } from "@prismicio/next";
import { repositoryName } from "@/prismicio";
import { Header } from "@/components/Header";
import { MotionLayout } from "@/components/MotionLayout";
import { getSettings, defaultSettings } from "@/lib/prismic-settings";
import { untranslatedPageUids } from "@/lib/untranslated-pages";
import { resolveUrlLang } from "@/i18n";
import "../globals.css";

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const urlLang = resolveUrlLang(lang);
  const baseSettings = (await getSettings(urlLang)) || defaultSettings;
  // Menu and footer link straight to English for pages not translated into this language yet.
  const settings = { ...baseSettings, untranslated: await untranslatedPageUids(urlLang) };

  return (
    <>
      <Header settings={settings as any} urlLang={urlLang} />
      <MotionLayout settings={settings as any}>{children}</MotionLayout>
      <PrismicPreview repositoryName={repositoryName} />
    </>
  );
}
