# Ohmwork 한국어판

손으로 조작하는 시뮬레이션으로 전자회로를 배우는 인터랙티브 교재입니다. 전압·전류·저항부터 반도체, 디지털 회로, 마이크로컨트롤러, 센서, 무선 통신, PCB 설계까지 4단계·12장·54개 강의가 들어 있습니다.

**웹사이트:** https://jaewook6488.github.io/ohmwork-ko/

슬라이더와 스위치를 움직이면 계산값, 회로도, 파형이 즉시 바뀝니다. 퀴즈, 공학용 계산기, 회로 기호와 용어집, 학습 진도 저장 및 전체 검색 기능도 사용할 수 있습니다. 진도는 브라우저에만 저장됩니다.

강의 애니메이션에는 한국어 음성과 자막, 대본을 넣었습니다. 음성에 맞춰 장면과 효과음의 타이밍도 다시 구성했습니다.

## 로컬 실행

Node.js 22 이상이 필요합니다.

```bash
npm ci
npm run dev
```

```bash
npm test
npm run build
```

GitHub Pages는 `main` 브랜치에 푸시할 때 GitHub Actions로 배포됩니다.

한국어 애니메이션 음성을 다시 만들 때는 `ffmpeg`, `numpy`, `edge-tts`가 필요합니다. 설치 후 `python scripts/films/build_korean.py --all`을 실행하세요.

## 원작과 라이선스

이 프로젝트는 [linjiejim/ohmwork](https://github.com/linjiejim/ohmwork)의 한국어판입니다. 원작자 Jim Lin과 기여자에게 감사드립니다. 원본 코드와 강의 콘텐츠는 [MIT 라이선스](LICENSE)를 따릅니다. 한국어 번역과 변경 사항도 같은 라이선스로 제공합니다.
