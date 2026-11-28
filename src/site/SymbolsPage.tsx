import type * as React from "react"
import { Link } from "react-router-dom"
import { Page, PageHeader, Section } from "@/components/ui/page"
import { Antenna, Battery, Bjt, Capacitor, Chip, Crystal, Diode, Fuse, Gate, Ground, Inductor, Junction, Lamp, Led, Meter, Mosfet, OpAmp, Port, Potentiometer, Rail, Resistor, Schematic, Source, Switch, Wire } from "@/lab"

interface SymbolItem {
  name: string
  /** Reference designator prefix on real schematics. */
  designator?: string
  note: string
  draw: React.ReactNode
}

// Each picture is 150 × 90 with the part centred at (75, 48).
const X = 75
const Y = 48

const GROUPS: { title: string; lesson?: { to: string; label: string }; items: SymbolItem[] }[] = [
  {
    title: "저항, 커패시터, 인덕터",
    lesson: { to: "/learn/components", label: "기본 부품" },
    items: [
      { name: "저항", designator: "R", note: "전류 제한, 전압 분배, 풀업. 꺾인 선은 미국식 표기법입니다.", draw: <Resistor x={X} y={Y} /> },
      { name: "저항 (국가 표준)", designator: "R", note: "국가 표준과 IEC는 직사각형으로 그리며, 의미는 완전히 같습니다.", draw: <Resistor x={X} y={Y} variant="iec" /> },
      { name: "가변 저항", designator: "RV", note: "사선 화살표는 저항값을 조절할 수 있음을 나타냅니다.", draw: <Resistor x={X} y={Y} variable /> },
      { name: "전위차계", designator: "RP", note: "단자 3개: 양 끝은 저항 전체, 가운데 화살표는 슬라이딩 접점입니다.", draw: <Potentiometer x={X} y={Y + 6} /> },
      { name: "커패시터", designator: "C", note: "평행한 두 극판, 극성이 없습니다.", draw: <Capacitor x={X} y={Y} /> },
      { name: "전해 커패시터", designator: "C", note: "극성이 있으며, '+' 쪽을 높은 전위에 연결합니다. 거꾸로 연결하면 손상됩니다.", draw: <Capacitor x={X} y={Y} polarized /> },
      { name: "인덕터", designator: "L", note: "연속된 코일", draw: <Inductor x={X} y={Y} /> },
      { name: "자성 코어 인덕터", designator: "L", note: "두 줄 선은 철심 또는 페라이트 코어를 나타냅니다.", draw: <Inductor x={X} y={Y} core /> },
      { name: "수정 발진기", designator: "Y", note: "두 극판 사이에 끼운 수정 결정으로, 정확한 클록 주파수를 제공합니다.", draw: <Crystal x={X} y={Y} /> },
      { name: "퓨즈", designator: "F", note: "전류가 과도하면 끊어져 뒤쪽 회로를 보호합니다.", draw: <Fuse x={X} y={Y} /> },
    ],
  },
  {
    title: "전원과 접지",
    lesson: { to: "/learn/schematics/reading-schematics", label: "회로도 읽는 법" },
    items: [
      { name: "배터리", designator: "BT", note: "긴 선이 양극, 짧고 굵은 선이 음극입니다.", draw: <Battery x={X} y={Y} /> },
      { name: "직류 전압원", designator: "V", note: "이상적인 전압원이며, 극성(+/−)이 표시되어 있습니다.", draw: <Source x={X} y={Y} /> },
      { name: "교류 전원", designator: "V", note: "원 안에 사인파가 있습니다.", draw: <Source x={X} y={Y} kind="ac" /> },
      { name: "전류원", designator: "I", note: "화살표는 전류 방향입니다.", draw: <Source x={X} y={Y} kind="current" /> },
      {
        name: "접지",
        designator: "GND",
        note: "0 V 기준점. 이 기호가 그려진 곳은 모두 연결되어 있습니다.",
        draw: (
          <>
            <Wire points={[[X, Y - 22], [X, Y - 6]]} />
            <Ground x={X} y={Y - 6} />
          </>
        ),
      },
      {
        name: "전원 레일",
        designator: "VCC",
        note: "짧은 가로선과 이름. 같은 이름의 전원 기호는 모두 연결됩니다.",
        draw: (
          <>
            <Rail x={X} y={Y + 6} label="3V3" />
            <Wire points={[[X, Y + 6], [X, Y + 24]]} />
          </>
        ),
      },
    ],
  },
  {
    title: "다이오드",
    lesson: { to: "/learn/semiconductors/diodes", label: "다이오드" },
    items: [
      { name: "다이오드", designator: "D", note: "삼각형은 전류가 흐를 수 있는 방향을 가리키며, 세로선 쪽이 음극(캐소드)입니다.", draw: <Diode x={X} y={Y} /> },
      { name: "제너 다이오드", designator: "D / ZD", note: "세로선 양 끝이 꺾여 있습니다. 역방향으로 작동하며, 전압이 정격값으로 안정됩니다.", draw: <Diode x={X} y={Y} variant="zener" /> },
      { name: "쇼트키 다이오드", designator: "D", note: "세로선 양 끝이 S자 모양입니다. 전압 강하가 낮고 속도가 빠릅니다.", draw: <Diode x={X} y={Y} variant="schottky" /> },
      { name: "발광 다이오드", designator: "D / LED", note: "바깥쪽을 향한 화살표 두 개는 빛을 냄을 나타냅니다.", draw: <Led x={X} y={Y + 4} brightness={0.9} /> },
      { name: "포토다이오드", designator: "D", note: "안쪽을 향한 화살표 두 개는 빛을 받음을 나타냅니다.", draw: <Diode x={X} y={Y + 4} variant="photo" /> },
    ],
  },
  {
    title: "트랜지스터",
    lesson: { to: "/learn/semiconductors/bjt", label: "바이폴라 트랜지스터(BJT)" },
    items: [
      { name: "NPN 트랜지스터", designator: "Q", note: "화살표는 이미터에 있으며 바깥쪽을 향합니다. 왼쪽은 베이스, 위쪽은 컬렉터입니다.", draw: <Bjt x={X - 6} y={Y - 3} /> },
      { name: "PNP 트랜지스터", designator: "Q", note: "화살표가 안쪽을 향해 베이스를 가리킵니다.", draw: <Bjt x={X - 6} y={Y - 3} type="pnp" /> },
      { name: "N 채널 MOSFET", designator: "Q", note: "왼쪽은 게이트, 위는 드레인, 아래는 소스. 화살표는 채널을 가리킵니다.", draw: <Mosfet x={X - 6} y={Y - 3} /> },
      { name: "P 채널 MOSFET", designator: "Q", note: "화살표가 채널에서 바깥쪽을 향합니다.", draw: <Mosfet x={X - 6} y={Y - 3} type="p" /> },
    ],
  },
  {
    title: "집적 회로와 논리 게이트",
    lesson: { to: "/learn/digital/logic-gates", label: "논리 레벨과 논리 게이트" },
    items: [
      { name: "연산 증폭기", designator: "U", note: "삼각형: 왼쪽 두 입력(−, +), 오른쪽 출력.", draw: <OpAmp x={X - 2} y={Y - 3} /> },
      { name: "칩", designator: "U", note: "다른 칩은 모두 사각형으로 그리고, 핀 옆에 이름을 씁니다.", draw: <Chip x={X} y={Y - 3} w={100} h={50} label="U1" left={["VCC", "IN"]} right={["OUT", "GND"]} /> },
      { name: "AND 게이트", designator: "AND", note: "입력이 모두 1이어야 출력이 1입니다.", draw: <Gate x={X} y={Y - 4} type="and" /> },
      { name: "OR 게이트", designator: "OR", note: "입력 중 하나라도 1이면 출력이 1입니다.", draw: <Gate x={X} y={Y - 4} type="or" /> },
      { name: "NOT 게이트", designator: "NOT", note: "출력은 입력과 반대입니다. 작은 원은 반전을 뜻합니다.", draw: <Gate x={X} y={Y - 4} type="not" /> },
      { name: "낸드 게이트", designator: "NAND", note: "AND 게이트 뒤에 반전 표시용 작은 원을 붙입니다.", draw: <Gate x={X} y={Y - 4} type="nand" /> },
      { name: "노어 게이트", designator: "NOR", note: "OR 게이트 뒤에 반전을 붙입니다.", draw: <Gate x={X} y={Y - 4} type="nor" /> },
      { name: "XOR 게이트", designator: "XOR", note: "두 입력이 서로 다를 때만 출력이 1입니다.", draw: <Gate x={X} y={Y - 4} type="xor" /> },
    ],
  },
  {
    title: "스위치, 표시등, 연결",
    lesson: { to: "/learn/schematics/symbols", label: "회로도 기호" },
    items: [
      { name: "스위치", designator: "SW", note: "레버가 들려 있으면 끊김, 내려와 있으면 연결입니다.", draw: <Switch x={X} y={Y + 4} /> },
      { name: "램프", designator: "HL", note: "원 안에 X자.", draw: <Lamp x={X} y={Y} brightness={0.7} /> },
      { name: "전압계", designator: "V", note: "측정 대상 소자의 양 끝에 병렬로 연결합니다.", draw: <Meter x={X} y={Y} letter="V" /> },
      { name: "전류계", designator: "A", note: "측정 가지에 직렬로 연결합니다.", draw: <Meter x={X} y={Y} letter="A" /> },
      { name: "모터", designator: "M", note: "원 안에 M.", draw: <Meter x={X} y={Y} letter="M" /> },
      { name: "안테나", designator: "ANT", note: "RF 신호가 여기에서 들어오고 나갑니다.", draw: <Antenna x={X} y={Y + 22} /> },
      {
        name: "연결점",
        note: "교차점에 속이 찬 점이 있으면 도선이 연결된 것입니다.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
            <Junction x={X} y={Y} />
          </>
        ),
      },
      {
        name: "비연결 교차",
        note: "점이 없는 교차는 두 선이 그냥 지나칠 뿐 서로 연결되지 않습니다.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
          </>
        ),
      },
      {
        name: "포트 / 테스트 포인트",
        designator: "TP",
        note: "속이 빈 원에 이름을 붙인 것: 신호가 드나드는 지점, 또는 프로브로 측정하기 위한 지점.",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X - 4, Y]]} />
            <Port x={X} y={Y} label="OUT" />
          </>
        ),
      },
    ],
  },
]

/** The symbols drawn by the same kit the lessons use, so what you learn here is what you see there. */
export function SymbolsPage() {
  return (
    <Page width="wide">
      <PageHeader title="회로 기호 찾기" info="회로도의 흔한 기호: 모양, 부품 기호 문자, 읽는 방법." />
      {GROUPS.map((group) => (
        <Section
          key={group.title}
          title={group.title}
          actions={
            group.lesson && (
              <Link to={group.lesson.to} className="text-small text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground">
                관련 강의:{group.lesson.label}
              </Link>
            )
          }
        >
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {group.items.map((item) => (
              <li key={item.name} className="overflow-hidden rounded-lg border">
                <div className="bg-sunken px-2 py-1">
                  <Schematic width={150} height={90} minScale={0.6} label={item.name}>
                    {item.draw}
                  </Schematic>
                </div>
                <div className="border-t px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-body font-medium">{item.name}</span>
                    {item.designator && <span className="tabular shrink-0 text-caption text-faint-foreground">{item.designator}</span>}
                  </div>
                  <p className="mt-0.5 text-small text-muted-foreground">{item.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </Page>
  )
}
