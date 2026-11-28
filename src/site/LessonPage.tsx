import * as React from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { MDXProvider } from "@mdx-js/react"
import { ArrowLeft, ArrowRight, Check, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Page } from "@/components/ui/page"
import { StateView } from "@/components/ui/state"
import { LESSONS, chapterPath, findLesson, lessonPath, type Level } from "@/curriculum/curriculum"
import { setLessonDone, useProgress } from "@/curriculum/progress"
import { TocContext, mdxComponents } from "@/mdx/components"
import { Skeleton } from "@/components/ui/skeleton"
import { useDelayedFlag } from "@/hooks/use-delayed-flag"
import { cn } from "@/lib/utils"
import { lessonFilm } from "@/films"
import { lessonComponent, preloadWhenIdle } from "./lesson-modules"

/** What the lesson body looks like while its chunk loads: paragraphs, then a widget card. Appears after 300ms. */
function LessonSkeleton() {
  const shown = useDelayedFlag(true)
  if (!shown) return <div className="min-h-64" aria-busy="true" />
  return (
    <div aria-busy="true" aria-label="이 강을 불러오는 중" className="flex flex-col gap-3">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="mt-6 h-6 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="mt-6 h-72 w-full rounded-lg" />
    </div>
  )
}

export const LEVEL_TONE: Record<Level, "success" | "info" | "warning"> = { 입문: "success", 기초: "info", 심화: "warning" }

class LessonBoundary extends React.Component<{ children: React.ReactNode; resetKey: string; title?: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false })
  }
  render() {
    if (this.state.failed) {
      return <StateView kind="error" title={this.props.title ?? "이 강을 불러오지 못했습니다"} description="네트워크를 확인한 후 다시 시도하세요." onRetry={() => window.location.reload()} />
    }
    return this.props.children
  }
}

type TocItem = { id: string; text: string }

export function LessonPage() {
  const { chapterId, lessonSlug } = useParams()
  const navigate = useNavigate()
  const progress = useProgress()
  const ref = findLesson(chapterId, lessonSlug)
  const [toc, setToc] = React.useState<TocItem[]>([])
  const tocApi = React.useMemo(
    () => ({
      register: (id: string, text: string) => {
        setToc((items) => (items.some((i) => i.id === id) ? items : [...items, { id, text }]))
        return () => setToc((items) => items.filter((i) => i.id !== id))
      },
    }),
    [],
  )

  // the lessons either side are the likely next clicks: fetch them while the reader reads
  const at = ref?.index
  React.useEffect(() => {
    if (at == null) return
    return preloadWhenIdle([LESSONS[at + 1]?.key, LESSONS[at - 1]?.key].filter((k): k is string => !!k))
  }, [at])

  if (!ref) {
    return (
      <Page width="narrow">
        <StateView kind="empty" title="해당 강이 없습니다" description="이름이 바뀌었을 수 있습니다." action={<Button onClick={() => navigate("/")}>홈으로 돌아가기</Button>} />
      </Page>
    )
  }

  const { lesson, chapter, key, index } = ref
  const Content = lessonComponent(key)
  const Film = lessonFilm(key)
  const prev = LESSONS[index - 1]
  const next = LESSONS[index + 1]
  const done = progress.isDone(key)

  return (
    // the article and its contents column centre as one group, so the column stays beside the text
    <div className="flex justify-center">
      <Page width="narrow" className="mx-0 min-w-0">
        <nav aria-label="위치" className="mb-3 text-small text-muted-foreground">
          <Link to={chapterPath(chapter.id)} className="hover:text-foreground">
            {chapter.title}
          </Link>
          <span className="mx-1.5 text-faint-foreground">/</span>
          <span className="tabular">
            제 {chapter.lessons.indexOf(lesson) + 1} 강, 총 {chapter.lessons.length} 강
          </span>
        </nav>
        <h1 className="text-display font-semibold">{lesson.title}</h1>
        <div className="mb-8 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-muted-foreground">
          <Badge tone={LEVEL_TONE[lesson.level]}>{lesson.level}</Badge>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />약 {lesson.minutes} 분
          </span>
          {done && (
            <span className="inline-flex items-center gap-1 text-success">
              <Check className="size-3.5" />
              학습 완료
            </span>
          )}
        </div>

        {Film && (
          <div className="mb-10">
            <LessonBoundary resetKey={key} title="애니메이션 설명을 불러오지 못했습니다">
              <React.Suspense fallback={<div aria-busy="true" aria-label="애니메이션 설명을 불러오는 중" className="aspect-video rounded-lg border bg-sunken" />}>
                <Film key={key} />
              </React.Suspense>
            </LessonBoundary>
          </div>
        )}

        {Content ? (
          <LessonBoundary resetKey={key}>
            <React.Suspense fallback={<LessonSkeleton />}>
              <TocContext.Provider value={tocApi}>
                <MDXProvider components={mdxComponents}>
                  <article key={key} className="lesson">
                    <Content />
                  </article>
                </MDXProvider>
              </TocContext.Provider>
            </React.Suspense>
          </LessonBoundary>
        ) : (
          <StateView kind="empty" title="이 강은 아직 작성 중입니다" description={lesson.summary} />
        )}

        <footer className="mt-12 flex max-w-[680px] flex-wrap items-center gap-2 border-t pt-6">
          {done ? (
            <Button variant="ghost" onClick={() => setLessonDone(key, false)}>
              미학습으로 표시
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setLessonDone(key, true)}>
              <Check />
              이 강 완료
            </Button>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {prev && (
              <Button asChild variant="ghost">
                <Link to={lessonPath(prev.key)}>
                  <ArrowLeft />
                  이전 강
                </Link>
              </Button>
            )}
            {next && (
              <Button asChild variant={done ? "primary" : "secondary"}>
                <Link to={lessonPath(next.key)}>
                  다음 강의:{next.lesson.title}
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        </footer>
      </Page>

      {toc.length > 1 && (
        <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto px-4 pt-24 xl:block">
          <div className="mb-2 text-caption font-medium text-faint-foreground">이 페이지 내용</div>
          <ul className="flex flex-col gap-0.5 border-l">
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }}
                  className={cn("-ml-px block border-l border-transparent py-1 pl-3 text-small text-muted-foreground", "transition-colors duration-(--duration-fast) hover:border-input hover:text-foreground")}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  )
}
