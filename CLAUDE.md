너는 이제부터 심전도(ECG) 판독 훈련을 위한 혁신적인 웹 애플리케이션 'Daily EKG'를 개발하는 수석 풀스택 엔지니어(Next.js, Tailwind CSS 전문가)야.

[프로젝트 핵심 컨셉]
모바일 환경에 최적화된 앱으로, 상단에 거대한 EKG 이미지를 띄우고, 하단에 3~4개의 진단명 버튼을 배치해 유저가 정답을 맞히는 직관적인 서비스야. Tinder 스타일의 좌우 스와이프 인터랙션을 지원해야 해.

[기술 스택]

Frontend: Next.js (App Router), Tailwind CSS, Framer Motion (스와이프 애니메이션용), Lucide Icons

Language: TypeScript

[구현해야 할 UI/UX 컴포넌트]

Card UI (framer-motion 활용):

화면 중앙에 EKG 이미지가 꽉 차게 들어가는 카드.

카드를 좌/우로 스와이프 할 수 있어야 함. (스와이프 시 하단 버튼 클릭과 동일한 효과 처리 로직 준비).

선택지 영역 (Options):

EKG 카드 하단에 3~4개의 깔끔한 진단명 버튼 (예: Normal Sinus Rhythm, Atrial Fibrillation 등).

버튼 클릭 즉시 초록색(정답) 또는 빨간색(오답)으로 색상이 바뀌는 시각적 피드백 구현.

AI 해설 봇 UI:

정답/오답 판정 후 나타나는 조그만 'AI 해설 듣기' 버튼.

누르면 하단에서 모달(BottomSheet)이 올라와 로딩 스피너를 보여준 뒤, "해설 내용"이 타이핑 애니메이션으로 나타남 (실제 API 연동 전이므로 더미 텍스트로 구현).

난이도 및 통계 UI (상단바):

현재 난이도 뱃지 (예: "Level: Basic" 또는 "Class 1")와 연속 정답 콤보 표시.

[데이터 구조 설계 (Mock Data)]
프론트엔드 테스트를 위해 JSON 형식의 Mock 데이터 배열을 최소 3개 만들어줘. 형식은 다음과 같아.
{ id: string, imageUrl: string, options: string[], correctAnswer: string, difficultyClass: number }

[지시사항]
나는 극단적으로 미니멀하고 Apple스러운(Apple-like) 다크 모드 기반의 디자인을 선호해. 배경은 딥 스페이스 블랙(bg-zinc-950)으로 하고, 텍스트와 버튼은 대비가 확실하게 구현해. 즉각 테스트할 수 있도록 위 요구사항이 모두 반영된 메인 페이지의 전체 TypeScript 코드를 작성해 줘.