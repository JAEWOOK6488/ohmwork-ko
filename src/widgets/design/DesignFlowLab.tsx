import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button, ControlField, Lab, LabControls, LabStage } from "@/lab"

interface Stage {
  name: string
  /** What this stage hands to the next one. */
  output: string
  /** The same stage in the lesson's running project. */
  example: string
  /** The classic way to get it wrong. */
  mistake: string
}

const STAGES: Stage[] = [
  {
    name: "요구사항",
    output: "요구사항 표 한 페이지: 기능, 전원, 크기, 비용, 사용 환경. 항목마다 수치가 있어야 합니다.",
    example: "1분마다 온습도를 기록하고, CR2032 배터리 한 개로 1년을 쓰며, 기판은 40 × 30 mm 이하, 부품 비용은 30위안 이내, 실내 사용.",
    mistake: "요구사항이 '온습도계 하나 만들기'라는 한 문장뿐이었습니다. 그리다 보니 배터리 수명과 크기가 정해지지 않았다는 것을 뒤늦게 알게 되었고, 앞서 한 부품 선정이 모두 무효가 되었습니다.",
  },
  {
    name: "블록 다이어그램",
    output: "시스템 블록도: 블록 하나에 기능 하나, 연결선에는 인터페이스와 전압을 표시합니다.",
    example: "배터리 → 마이크로컨트롤러; 마이크로컨트롤러와 온습도 센서는 I²C로, 플래시 메모리와는 SPI로 연결; 다운로드 포트와 시리얼 포트를 인출.",
    mistake: "블록도를 건너뛰고 바로 회로도를 그리면, 다 그리고 나서야 인터페이스가 부족하거나 양쪽 전압이 맞지 않는다는 것을 알게 됩니다.",
  },
  {
    name: "부품 선정",
    output: "핵심 부품 목록: 모델명, 패키지, 단가, 재고 확보처.",
    example: "대기 전류 2 μA급 저전력 마이크로컨트롤러; I²C 인터페이스 온습도 센서(SHT30 계열); CR2032 배터리 홀더.",
    mistake: "구입할 수 없거나 단종 예정인 모델을 고른 경우; 직접 납땜할 수 없는 패키지(BGA, 0.4 mm 피치 QFN)를 고른 경우.",
  },
  {
    name: "회로도",
    output: "완성된 회로도: 모든 부품을 데이터시트의 대표 응용 회로대로 연결합니다.",
    example: "마이크로컨트롤러 최소 시스템, 센서, I²C용 4.7 kΩ 풀업 두 개, 배터리 홀더, 다운로드 포트.",
    mistake: "핀을 기억에 의존해 그리거나, 참고 설계를 옮겨 그릴 때 데이터시트 각주에서 요구하는 커패시터를 빠뜨리는 경우.",
  },
  {
    name: "검토",
    output: "항목별로 체크하는 점검표. 가능하면 다른 사람에게 한 번 더 확인받으세요.",
    example: "모든 전원 핀 옆에 100 nF; I²C에 풀업; 사용하지 않는 핀은 데이터시트대로 처리; 전원과 I²C에 테스트 포인트 확보.",
    mistake: "다운로드 포트를 빼는 것을 잊음; TX와 RX가 교차되지 않음; 전원 극성, 다이오드 방향을 반대로 그림.",
  },
  {
    name: "PCB",
    output: "배치·배선이 끝나고 설계 규칙 검사(DRC) 오류가 0인 PCB 파일.",
    example: "디커플링 커패시터는 칩 전원 핀에 바짝 붙이고; 센서는 기판 가장자리에, 발열 부품에서 멀리 배치.",
    mistake: "패키지가 실물과 다름(핀 순서, 패드 크기); DRC 오류를 다 확인하기 전에 주문.",
  },
  {
    name: "시제품 납땜",
    output: "Gerber, 드릴 파일, BOM을 공장에 넘기고; 기판을 받아 첫 번째 것을 납땜.",
    example: "기판 5장을 주문하고, 먼저 1장만 납땜; 나머지는 비교 및 재작업용으로 보관.",
    mistake: "BOM의 모델명과 패키지가 맞지 않음; 극성 있는 부품을 반대로 납땜; QFN 하단 냉납.",
  },
  {
    name: "전원 인가 및 디버깅",
    output: "테스트 기록: 각 라인의 전압, 동작 전류, 기능별 정상 여부.",
    example: "가변 전원을 50 mA 전류 제한으로 설정해 전원 인가; 먼저 3 V 전원을 측정; 그다음 대기 전류가 수 μA인지 측정.",
    mistake: "납땜 후 바로 배터리 장착; 전류 제한이 없어 어디든 단락되면 연기가 남.",
  },
  {
    name: "반복 개선",
    output: "문제 목록, 그리고 동시에 수정한 회로도와 PCB(다음 버전).",
    example: "1차 버전은 점퍼선으로 I²C 역연결 문제를 해결했고, 수정 내용을 회로도에 다시 반영한 뒤 2차 버전을 제작.",
    mistake: "점퍼선으로 고친 것으로 끝내고 기록하지 않음; 2차 버전에서 같은 실수를 그대로 반복.",
  },
]

/** Stepper through the design flow: what each stage produces, in the logger project, and how it usually goes wrong. */
export function DesignFlowLab() {
  const [step, setStep] = React.useState(0)
  const s = STAGES[step]
  return (
    <Lab title="설계 흐름 한 번 살펴보기" hint="아무 단계나 눌러서, 그 단계에서 내놓아야 할 결과물, 온습도 기록기에서 어떤 모습인지, 가장 쉽게 틀리는 부분이 어디인지 확인하세요." onReset={() => setStep(0)}>
      <LabStage>
        <ol className="flex flex-wrap gap-1.5">
          {STAGES.map((st, i) => (
            <li key={st.name}>
              <Button size="sm" variant={i === step ? "primary" : "secondary"} aria-pressed={i === step} onClick={() => setStep(i)}>
                <span className="tabular">{i + 1}</span>
                {st.name}
              </Button>
            </li>
          ))}
        </ol>
      </LabStage>
      <dl aria-live="polite" className="grid gap-x-8 gap-y-3 px-4 py-3 text-small @xl:grid-cols-3">
        <div>
          <dt className="text-caption text-faint-foreground">이 단계의 산출물</dt>
          <dd className="mt-0.5">{s.output}</dd>
        </div>
        <div>
          <dt className="text-caption text-faint-foreground">온습도 기록기에서</dt>
          <dd className="mt-0.5">{s.example}</dd>
        </div>
        <div>
          <dt className="text-caption text-faint-foreground">자주 하는 실수</dt>
          <dd className="mt-0.5 text-warning">{s.mistake}</dd>
        </div>
      </dl>
      <LabControls>
        <ControlField label={`제 ${step + 1} 단계, 총 ${STAGES.length} 단계:${s.name}`}>
          <Button size="sm" disabled={step === 0} onClick={() => setStep((v) => Math.max(0, v - 1))}>
            <ChevronLeft aria-hidden />
            이전 단계
          </Button>
          <Button size="sm" disabled={step === STAGES.length - 1} onClick={() => setStep((v) => Math.min(STAGES.length - 1, v + 1))}>
            다음 단계
            <ChevronRight aria-hidden />
          </Button>
        </ControlField>
      </LabControls>
    </Lab>
  )
}
