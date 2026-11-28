import { BatteryMedium, Binary, Combine, Divide, Hourglass, Lightbulb, Omega, Palette, RadioTower, Timer, Volume2, Waves, type LucideIcon } from "lucide-react"

/*
 * The toolbox's list: names, icons, order and search words. The sidebar's ⌘K palette reads it, so it
 * stays free of the calculators themselves (those, with KaTeX, load with the tools page).
 * Ids are URLs (/tools/<id>): don't rename one that has shipped.
 */
export interface ToolMeta {
  id: string
  title: string
  icon: LucideIcon
  /** Extra words the ⌘K palette matches. */
  keywords: string[]
  /** The lesson that explains it: "basics/ohms-law". */
  lesson?: string
}

export const TOOL_GROUPS: { label: string; tools: ToolMeta[] }[] = [
  {
    label: "부품",
    tools: [
      { id: "color-code", title: "저항 색띠", icon: Palette, keywords: ["color code", "resistor", "색띠", "색 코드", "판독값", "E24", "E96"], lesson: "components/resistors" },
      { id: "led", title: "LED 전류 제한 저항", icon: Lightbulb, keywords: ["LED", "전류 제한 저항", "current limiting", "전압 강하"], lesson: "semiconductors/leds-zeners" },
      { id: "series-parallel", title: "저항의 직렬과 병렬", icon: Combine, keywords: ["series", "parallel", "직렬", "병렬", "등가 저항"], lesson: "basics/series-parallel" },
    ],
  },
  {
    label: "회로",
    tools: [
      { id: "ohm", title: "옴의 법칙과 전력", icon: Omega, keywords: ["ohm's law", "V=IR", "옴", "전류", "전압", "전력"], lesson: "basics/ohms-law" },
      { id: "divider", title: "분압기", icon: Divide, keywords: ["voltage divider", "분압", "분압 저항"], lesson: "basics/voltage-divider" },
      { id: "battery", title: "배터리 사용 시간", icon: BatteryMedium, keywords: ["battery", "mAh", "사용 시간", "배터리"], lesson: "basics/power-energy" },
    ],
  },
  {
    label: "교류와 RF",
    tools: [
      { id: "rc", title: "RC 시간 상수와 차단 주파수", icon: Hourglass, keywords: ["RC", "time constant", "cutoff", "시간 상수", "차단 주파수", "필터링"], lesson: "ac-signals/rc-filters" },
      { id: "lc", title: "LC 공진 주파수", icon: Waves, keywords: ["LC", "resonance", "공진", "공진 주파수"], lesson: "ac-signals/resonance" },
      { id: "decibel", title: "데시벨 환산", icon: Volume2, keywords: ["dB", "dBm", "decibel", "데시벨"], lesson: "ac-signals/spectrum" },
      { id: "wavelength", title: "주파수와 파장", icon: RadioTower, keywords: ["wavelength", "frequency", "파장", "안테나", "antenna"], lesson: "rf/em-waves" },
    ],
  },
  {
    label: "디지털과 타이밍",
    tools: [
      { id: "adc", title: "ADC 분해능", icon: Binary, keywords: ["ADC", "LSB", "분해능", "기준 전압"], lesson: "digital/adc-dac" },
      { id: "555", title: "555 비안정 발진", icon: Timer, keywords: ["555", "astable", "발진", "듀티 사이클"], lesson: "analog/oscillators-555" },
    ],
  },
]

/** Every tool in on-screen order. The first is what /tools opens on a wide screen. */
export const TOOLS: ToolMeta[] = TOOL_GROUPS.flatMap((g) => g.tools)

export const toolPath = (id: string) => `/tools/${id}`
