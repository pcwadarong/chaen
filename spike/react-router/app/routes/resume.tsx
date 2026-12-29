import { generateMetadata } from '@/app/[locale]/resume/page';
import type { AppLocale } from '@/i18n/routing';
import { getResumePageData } from '@/views/resume/model/get-resume-page-data';
import { ResumePage } from '@/views/resume/ui/resume-page';

import { BodyHtmlContext } from '../body-html';
import { publicHtmlHeaders } from '../html-cache';
import { toMeta } from '../seo';
import { getBodyHtml } from '../stored-body.server';

import type { Route } from './+types/resume';

export const headers = publicHtmlHeaders;

export const loader = async ({ params }: Route.LoaderArgs) => {
  const [pageData, metadata] = await Promise.all([
    getResumePageData(params),
    generateMetadata({ params: Promise.resolve(params) }),
  ]);
  const { body, ...content } = pageData.content;

  return {
    bodyHtml: await getBodyHtml({ locale: content.locale as AppLocale, markdown: body }),
    meta: toMeta(metadata),
    pageData: { ...pageData, content: { ...content, body: '' } },
  };
};

export const meta = ({ loaderData }: Route.MetaArgs) => loaderData?.meta ?? toMeta();

const ResumeRoute = ({ loaderData: { bodyHtml, pageData }, params }: Route.ComponentProps) => (
  <BodyHtmlContext value={{ html: bodyHtml, id: params.locale }}>
    <ResumePage {...pageData} prerenderResume={false} key={params.locale} />
  </BodyHtmlContext>
);

export default ResumeRoute;
