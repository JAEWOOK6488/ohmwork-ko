/*
 * What each URL is called, for the browser tab, search results and share cards.
 * The app sets document.title from it on every navigation; the build
 * (vite.config.ts) writes one HTML file per page with the same title,
 * description and Open Graph tags, plus sitemap.xml.
 *
 * vite.config.ts loads this file in plain Node, so it and what it imports
 * use relative paths, not the "@/" alias.
 */
import { CHAPTERS, LESSONS, chapterPath, lessonPath } from "../curriculum/curriculum.ts"
import { TOOLS, toolPath } from "./tools.ts"

export const SITE = {
  name: "Ohmwork",
  origin: "https://jaewook6488.github.io/ohmwork-ko",
  title: "Ohmwork · 인터랙티브 전자회로 교실",
  description: "손으로 조작하는 시뮬레이션과 애니메이션으로 배우는 전자회로. 전압과 전류부터 센서, 무선 통신, PCB 설계까지 차근차근 배워 보세요.",
  /** 1200 × 630, made by scripts/og-image.mjs */
  image: "/og.png",
}

export interface PageMeta {
  /** "/learn/basics/ohms-law": no trailing slash. */
  path: string
  title: string
  description: string
}

const lessonTitle = (key: string) => LESSONS.find((l) => l.key === key)?.lesson.title

/** Every page worth a URL of its own, in the order the course reads. */
export const SITE_PAGES: PageMeta[] = [
  { path: "/", title: SITE.title, description: SITE.description },
  ...CHAPTERS.flatMap((chapter) => [
    {
      path: chapterPath(chapter.id),
      title: `${chapter.title} · ${SITE.name}`,
      description: `${chapter.summary}총 ${chapter.lessons.length} 개 강의, 각 강의마다 직접 조절해 볼 수 있는 인터랙티브 시뮬레이션이 하나씩 있습니다.`,
    },
    ...LESSONS.filter((l) => l.chapter === chapter).map(({ key, lesson }) => ({
      path: lessonPath(key),
      title: `${lesson.title} · ${SITE.name}`,
      description: `${lesson.summary}「${chapter.title}」 한 장,${lesson.level}, 약 ${lesson.minutes} 분, 끌어가며 보는 인터랙티브 시뮬레이션.`,
    })),
  ]),
  {
    path: "/tools",
    title: `도구 상자 · ${SITE.name}`,
    description: `전자회로 자주 쓰는 계산기:${TOOLS.map((t) => t.title).join("、")}。`,
  },
  ...TOOLS.map((t) => {
    const lesson = t.lesson && lessonTitle(t.lesson)
    return {
      path: toolPath(t.id),
      title: `${t.title} · 도구 상자 · ${SITE.name}`,
      description: `${t.title}: Ohmwork 도구 상자의 온라인 계산기, 매개변수를 바꾸면 바로 결과가 나옵니다.${lesson ? `원리는 「${lesson}」 한 강.` : ""}`,
    }
  }),
  { path: "/symbols", title: `기호 빠른 찾기 · ${SITE.name}`, description: "회로도의 흔한 기호: 모양, 부품 기호 문자, 읽는 방법." },
  { path: "/glossary", title: `용어집 · ${SITE.name}`, description: "전자회로 강의에 나오는 용어와 약어를 각각 한두 문장으로 정리하고, 해당 내용을 다루는 강의를 덧붙였습니다." },
]

export const NOT_FOUND_TITLE = `페이지를 찾을 수 없습니다 · ${SITE.name}`

const byPath = new Map(SITE_PAGES.map((p) => [p.path, p]))

export function pageMeta(pathname: string): PageMeta | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  return byPath.get(path)
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/**
 * The built index.html, retitled for one page: title and description replaced,
 * canonical URL and share-card tags added. No page → the 404 fallback: kept out of search.
 */
export function pageHtml(html: string, page: PageMeta | undefined): string {
  const title = page?.title ?? NOT_FOUND_TITLE
  const description = page?.description ?? SITE.description
  const url = page && SITE.origin + page.path
  const tags = page
    ? [
        `<link rel="canonical" href="${esc(url!)}" />`,
        `<meta property="og:type" content="${page.path.startsWith("/learn/") ? "article" : "website"}" />`,
        `<meta property="og:site_name" content="${SITE.name}" />`,
        `<meta property="og:locale" content="ko_KR" />`,
        `<meta property="og:url" content="${esc(url!)}" />`,
        `<meta property="og:title" content="${esc(title)}" />`,
        `<meta property="og:description" content="${esc(description)}" />`,
        `<meta property="og:image" content="${SITE.origin}${SITE.image}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta name="twitter:card" content="summary_large_image" />`,
      ]
    : [`<meta name="robots" content="noindex" />`]
  const swaps: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`],
    [/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`],
    [/\s*<\/head>/, `\n    ${tags.join("\n    ")}\n  </head>`],
  ]
  // each tag must be there exactly once, or every page would quietly ship the home page's
  return swaps.reduce((out, [re, tag]) => {
    if (out.match(new RegExp(re, "g"))?.length !== 1) {
      throw new Error(`pageHtml: index.html needs exactly one ${re}; update the patterns in src/site/seo.ts`)
    }
    return out.replace(re, () => tag)
  }, html)
}

export function sitemapXml(pages: PageMeta[] = SITE_PAGES): string {
  const urls = pages.map((p) => `  <url><loc>${esc(SITE.origin + p.path)}</loc></url>`).join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
