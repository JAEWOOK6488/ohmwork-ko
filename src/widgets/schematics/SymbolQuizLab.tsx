import * as React from "react"
import { Check, X as Cross } from "lucide-react"
import { cn } from "@/lib/utils"
import { Battery, Bjt, Button, Capacitor, Crystal, Diode, Fuse, Gate, Ground, Inductor, Lab, LabNote, LabStage, Led, Mosfet, OpAmp, Resistor, Schematic, Switch, Wire } from "@/lab"
import { shuffled } from "./kit"

/*
 * Canvas 200 × 100, every symbol centred on (100, 50). Transistors sit at x − 6 so the
 * body (gate / base lead to the right-hand leads) looks centred; the op-amp at x − 2.
 * No designators or values are drawn: they would give the answer away.
 */
const X = 100
const Y = 50

interface Question {
  /** The right name. */
  name: string
  /** Three wrong names that look plausible next to this symbol. */
  wrong: [string, string, string]
  why: string
  draw: React.ReactNode
}

const DIODES = ["일반 다이오드", "제너 다이오드", "쇼트키 다이오드", "발광 다이오드"]
const TRANSISTORS = ["NPN 트랜지스터", "PNP 트랜지스터", "N 채널 MOSFET", "P 채널 MOSFET"]
const others = (all: string[], right: string) => all.filter((n) => n !== right) as [string, string, string]

const QUESTIONS: Question[] = [
  { name: "저항", wrong: ["인덕터", "퓨즈", "수정 발진기"], why: "지그재그 선은 미국 표준의 저항 표기법이며, 부품번호는 R입니다.", draw: <Resistor x={X} y={Y} /> },
  { name: "저항", wrong: ["퓨즈", "커패시터", "수정 발진기"], why: "중국 국가표준(GB)과 IEC는 저항을 속이 빈 직사각형으로 그리며, 부품번호는 R입니다. 퓨즈는 직사각형 안을 선이 가로지릅니다.", draw: <Resistor x={X} y={Y} variant="iec" /> },
  { name: "전해 커패시터", wrong: ["무극성 커패시터", "배터리", "수정 발진기"], why: "길이가 같은 두 극판에 「+」 기호가 붙은 것: 극성 전해 커패시터, 부품번호 C. 배터리의 두 극판은 길이가 다릅니다.", draw: <Capacitor x={X} y={Y} polarized /> },
  { name: "커패시터", wrong: ["배터리", "수정 발진기", "스위치"], why: "평행한 두 극판에 「+」 기호가 없는 것: 무극성 커패시터, 부품번호 C.", draw: <Capacitor x={X} y={Y} /> },
  { name: "인덕터", wrong: ["저항", "퓨즈", "수정 발진기"], why: "반원이 연달아 이어진 것이 코일입니다: 인덕터, 부품번호 L.", draw: <Inductor x={X} y={Y} /> },
  { name: "일반 다이오드", wrong: others(DIODES, "일반 다이오드"), why: "삼각형에 직선 세로선이 붙고 꺾임도 화살표도 없는 것: 일반 다이오드, 부품번호 D. 세로선 쪽 끝이 음극입니다.", draw: <Diode x={X} y={Y} /> },
  { name: "제너 다이오드", wrong: others(DIODES, "제너 다이오드"), why: "세로선 양 끝이 꺾여 있는 것: 제너 다이오드(정전압 다이오드)로, 회로에 역방향으로 연결해 씁니다.", draw: <Diode x={X} y={Y} variant="zener" /> },
  { name: "쇼트키 다이오드", wrong: others(DIODES, "쇼트키 다이오드"), why: "세로선 양 끝이 S자 모양으로 굽은 것: 쇼트키 다이오드, 순방향 전압 강하가 낮고 속도가 빠릅니다.", draw: <Diode x={X} y={Y} variant="schottky" /> },
  { name: "발광 다이오드", wrong: others(DIODES, "발광 다이오드"), why: "바깥쪽을 향한 두 화살표는 빛을 냄을 나타냅니다: LED, 부품번호 D 또는 LED.", draw: <Led x={X} y={Y + 4} /> },
  { name: "NPN 트랜지스터", wrong: others(TRANSISTORS, "NPN 트랜지스터"), why: "베이스는 굵은 세로선이고, 이미터의 화살표가 바깥을 향합니다: NPN 트랜지스터, 부품번호 Q.", draw: <Bjt x={X - 6} y={Y} /> },
  { name: "PNP 트랜지스터", wrong: others(TRANSISTORS, "PNP 트랜지스터"), why: "화살표가 안쪽을 향해 베이스를 가리킵니다: PNP 트랜지스터.", draw: <Bjt x={X - 6} y={Y} type="pnp" /> },
  { name: "N 채널 MOSFET", wrong: others(TRANSISTORS, "N 채널 MOSFET"), why: "게이트와 채널 사이에 틈(절연 게이트)이 있고, 화살표가 채널을 향합니다: N 채널 MOSFET, 부품번호 Q.", draw: <Mosfet x={X - 6} y={Y} /> },
  { name: "P 채널 MOSFET", wrong: others(TRANSISTORS, "P 채널 MOSFET"), why: "절연 게이트이며 화살표가 채널에서 멀어집니다: P 채널 MOSFET.", draw: <Mosfet x={X - 6} y={Y} type="p" /> },
  { name: "수정 발진기", wrong: ["커패시터", "퓨즈", "배터리"], why: "두 극판 사이에 결정이 끼어 있는 것: 수정 발진자, 부품번호 Y.", draw: <Crystal x={X} y={Y} /> },
  { name: "퓨즈", wrong: ["저항", "수정 발진기", "인덕터"], why: "직사각형 가운데를 선이 관통하는 것: 퓨즈, 부품번호 F.", draw: <Fuse x={X} y={Y} /> },
  { name: "배터리", wrong: ["전해 커패시터", "커패시터", "수정 발진기"], why: "길고 짧은 두 극판, 긴 쪽이 양극: 배터리, 부품번호 BT.", draw: <Battery x={X} y={Y} /> },
  { name: "스위치", wrong: ["퓨즈", "다이오드", "커패시터"], why: "들어 올린 지렛대 모양: 스위치, 부품번호 SW. 누르면 양 끝이 연결됩니다.", draw: <Switch x={X} y={Y + 4} /> },
  { name: "연산 증폭기", wrong: ["AND 게이트", "NOT 게이트", "다이오드"], why: "왼쪽에 입력 두 개가 있고 −, +가 표시된 삼각형: 연산 증폭기, 부품번호 U. NOT 게이트는 출력 끝에 작은 원이 있으며, 입력은 하나뿐입니다.", draw: <OpAmp x={X - 2} y={Y} /> },
  { name: "NOT 게이트", wrong: ["연산 증폭기", "다이오드", "AND 게이트"], why: "삼각형에 출력 끝의 작은 원이 붙은 것: NOT 게이트, 출력이 입력과 반대입니다. 칩 전체의 부품번호는 U입니다.", draw: <Gate x={X} y={Y} type="not" /> },
  {
    name: "접지",
    wrong: ["전원", "안테나", "테스트 포인트"],
    why: "길이가 긴 것에서 짧은 것으로 이어지는 여러 가로선: 접지(GND), 0 V 기준점. 이 기호가 그려진 곳은 모두 연결되어 있습니다.",
    draw: (
      <>
        <Wire points={[[X, Y - 26], [X, Y - 6]]} />
        <Ground x={X} y={Y - 6} />
      </>
    ),
  },
]

/** Seed of the first round; each "再来一轮" moves to the next seed, so every round has its own fixed order. */
const SEED = 2024

/** A symbol-naming game: one symbol, four names, a one-line explanation and a running score. */
export function SymbolQuizLab() {
  const [round, setRound] = React.useState(0)
  const [pos, setPos] = React.useState(0)
  const [picked, setPicked] = React.useState<string | null>(null)
  const [score, setScore] = React.useState(0)

  const order = React.useMemo(() => shuffled(QUESTIONS, SEED + round), [round])
  const q = order[Math.min(pos, order.length - 1)]
  const options = React.useMemo(() => shuffled([q.name, ...q.wrong], SEED * 31 + round * 101 + pos), [q, round, pos])
  const answered = picked != null
  const right = picked === q.name
  const last = pos === order.length - 1

  const pick = (name: string) => {
    if (answered) return
    setPicked(name)
    if (name === q.name) setScore((s) => s + 1)
  }
  const next = () => {
    if (!answered) return
    if (last) {
      setRound((r) => r + 1)
      setPos(0)
      setScore(0)
    } else {
      setPos((p) => p + 1)
    }
    setPicked(null)
  }
  const reset = () => {
    setRound(0)
    setPos(0)
    setPicked(null)
    setScore(0)
  }

  const done = pos + (answered ? 1 : 0)
  return (
    <Lab title="기호 알아보기" hint="도면을 보고 이름을 고르세요. 답하면 도면에서 어떻게 알아볼 수 있는지 알려주며, 그다음 「다음 문제」를 누르세요." onReset={reset}>
      <LabStage>
        <p className="mb-2 text-center text-small text-muted-foreground">
          제 <span className="tabular">{pos + 1}</span> 문제, 총 <span className="tabular">{order.length}</span> 문제: 이것은 무슨 기호입니까?
        </p>
        <Schematic width={200} height={100} label="식별할 회로 기호">
          {q.draw}
        </Schematic>
      </LabStage>
      <div className="grid gap-2 px-4 py-3 @md:grid-cols-2" role="group" aria-label="옵션">
        {options.map((name) => {
          const isRight = answered && name === q.name
          const isWrong = answered && name === picked && !right
          return (
            <Button
              key={name}
              disabled={answered && !isRight && !isWrong}
              onClick={() => pick(name)}
              aria-pressed={name === picked}
              className={cn("justify-start", isRight && "border-success bg-success-subtle hover:bg-success-subtle", isWrong && "border-destructive bg-destructive-subtle hover:bg-destructive-subtle")}
            >
              {isRight ? <Check aria-hidden className="text-success" /> : isWrong ? <Cross aria-hidden className="text-destructive" /> : null}
              {name}
            </Button>
          )
        })}
      </div>
      <LabNote tone={!answered ? "neutral" : right ? "good" : "bad"}>
        {!answered ? "이름을 하나 고르세요." : `${right ? "정답입니다." : `틀렸습니다. 이것은 ${q.name}。`}${q.why}`}
      </LabNote>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-small text-muted-foreground">
          점수 <span className="tabular font-medium text-foreground">{score}</span> / <span className="tabular">{done}</span>
          {answered && last && `, 이번 라운드를 마쳤습니다${score === order.length ? ", 전부 정답" : ""}`}
        </p>
        <Button size="sm" variant={answered ? "primary" : "secondary"} disabled={!answered} onClick={next}>
          {last ? "한 라운드 더" : "다음 문제"}
        </Button>
      </div>
    </Lab>
  )
}
