import * as React from "react"
import { Link } from "react-router-dom"
import { ArrowRight, BookA, Calculator, Shapes } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Page, Section } from "@/components/ui/page"
import { Progress } from "@/components/ui/progress"
import { LESSONS, STAGES, chapterPath, lessonPath } from "@/curriculum/curriculum"
import { useProgress } from "@/curriculum/progress"
import { Skeleton } from "@/components/ui/skeleton"

// The demo widget brings the lab toolkit and KaTeX with it; keep them out of the first download.
const OhmsLawLab = React.lazy(() => import("@/widgets/basics/OhmsLawLab").then((m) => ({ default: m.OhmsLawLab })))

const SHORTCUTS = [
  { to: "/tools", icon: Calculator, title: "도구함", text: "색띠, 분압, 전류 제한 저항, 필터 등 자주 쓰는 계산기가 모두 여기 있습니다." },
  { to: "/symbols", icon: Shapes, title: "회로 기호 찾기", text: "회로도 기호의 모양, 이름, 핀 구성을 알려드립니다." },
  { to: "/glossary", icon: BookA, title: "용어집", text: "처음 보는 단어와 약어는 여기서 한 문장 설명으로 찾아보세요." },
]

export function HomePage() {
  const progress = useProgress()
  const next = progress.next
  const minutes = LESSONS.reduce((sum, l) => sum + l.lesson.minutes, 0)
  return (
    <Page width="wide">
      <div className="grid items-start gap-x-12 gap-y-8 pb-4 pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-10">
        <div>
          <h1 className="break-keep text-display font-semibold sm:text-hero">직접 움직이며 배우는 전자회로</h1>
          <p className="mt-4 max-w-md text-reading text-muted-foreground">
            각 개념마다 직접 조작할 수 있는 작은 실험이 있습니다. 전압과 전류부터 센서, 무선 통신, PCB 설계까지 총 {LESSONS.length}개 강의를 차근차근 따라가 보세요.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild variant="primary" size="lg">
              <Link to={lessonPath(next.key)}>
                {progress.started ? `이어서 학습하기: ${next.lesson.title}` : "첫 강의 시작하기"}
                <ArrowRight />
              </Link>
            </Button>
          </div>
          {progress.started ? (
            <div className="mt-8 max-w-sm">
              <div className="mb-1.5 flex justify-between text-small text-muted-foreground">
                <span id="home-progress">학습 진도</span>
                <span className="tabular">
                  {progress.count} / {progress.total} 강
                </span>
              </div>
              <Progress value={progress.count} max={progress.total} aria-labelledby="home-progress" />
            </div>
          ) : (
            <dl className="mt-8 flex gap-8 text-small text-muted-foreground">
              {[
                [String(STAGES.length), "단계"],
                [String(LESSONS.length), "강의"],
                [`약 ${Math.round(minutes / 60)}`, "시간"],
              ].map(([n, label]) => (
                <div key={label}>
                  <dt className="tabular text-title-lg font-semibold text-foreground">{n}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <React.Suspense fallback={<Skeleton className="h-[380px] w-full rounded-lg" />}>
          <OhmsLawLab compact />
        </React.Suspense>
      </div>

      {STAGES.map((stage) => (
        <Section key={stage.id} title={stage.title}>
          <p className="-mt-2 mb-3 max-w-2xl text-body text-muted-foreground">{stage.summary}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stage.chapters.map((chapter) => {
              const done = progress.chapterCount(chapter)
              return (
                <Link
                  key={chapter.id}
                  to={chapterPath(chapter.id)}
                  className="flex flex-col rounded-lg border p-4 transition-colors duration-(--duration-fast) hover:border-input hover:bg-accent"
                >
                  <div className="flex items-center gap-2">
                    <chapter.icon className="size-5 text-muted-foreground" />
                    <h3 className="flex-1 text-heading font-semibold">{chapter.title}</h3>
                    <span className="tabular text-caption text-faint-foreground">
                      {done}/{chapter.lessons.length}
                    </span>
                  </div>
                  <p className="mt-1.5 text-small text-muted-foreground">{chapter.summary}</p>
                  <ul className="mt-3 flex flex-col gap-0.5 text-small text-muted-foreground">
                    {chapter.lessons.map((lesson) => (
                      <li key={lesson.slug} className="flex items-center gap-2">
                        <span aria-hidden className={progress.isDone(`${chapter.id}/${lesson.slug}`) ? "size-1.5 rounded-full bg-success" : "size-1.5 rounded-full bg-input"} />
                        <span className="truncate">{lesson.title}</span>
                      </li>
                    ))}
                  </ul>
                </Link>
              )
            })}
          </div>
        </Section>
      ))}

      <Section title="바로 찾아보기">
        <div className="grid gap-3 sm:grid-cols-3">
          {SHORTCUTS.map((s) => (
            <Link key={s.to} to={s.to} className="rounded-lg border p-4 transition-colors duration-(--duration-fast) hover:border-input hover:bg-accent">
              <div className="flex items-center gap-2">
                <s.icon className="size-5 text-muted-foreground" />
                <h3 className="text-heading font-semibold">{s.title}</h3>
              </div>
              <p className="mt-1.5 text-small text-muted-foreground">{s.text}</p>
            </Link>
          ))}
        </div>
      </Section>
    </Page>
  )
}
