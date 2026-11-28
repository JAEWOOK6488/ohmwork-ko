import { Plot, trace } from "@/lab"

/*
 * Static figure: how much heat the teaching LDO (OW1117-3.3, θJA = 90 °C/W) may dissipate
 * at each ambient temperature, P = (TJ − TA) / θJA, for TJ = 125 °C (recommended) and 150 °C (absolute maximum).
 */
const THETA = 90
const allowed = (tjMax: number) => (ta: number) => Math.max(0, (tjMax - ta) / THETA)

export function DeratingFigure() {
  return (
    <Plot
      height={220}
      x={{ min: -40, max: 150, label: "주변 온도 TA (°C)" }}
      y={{ min: 0, max: 2.2, label: "허용 발열 (W)" }}
      series={[
        { fn: allowed(125), label: "접합 온도 125 °C 이하 (권장)", color: trace.power },
        { fn: allowed(150), label: "접합 온도 150 °C 이하 (한계)", color: trace.ref, dashed: true },
      ]}
      markers={[{ x: 40, y: allowed(125)(40), label: "40 °C에서 약 0.94 W", color: trace.power }]}
      ariaLabel="디레이팅 곡선: 주변 온도가 높을수록 레귤레이터의 허용 발열은 작아지며, 권장 접합 온도 125 °C 기준으로 25 °C에서 약 1.1 W, 125 °C에서는 0으로 떨어집니다."
    />
  )
}
