# Voice Chat Skill

음성 인식(STT)과 음성 합성(TTS)을 제공하는 재사용 가능한 skill 모듈.

## 파일 구조

```
skills/voice/
├── router.js         # 서버 — TTS Express 라우터
├── voice-chat.js     # 클라이언트 — STT + TTS 클래스 (ES Module)
└── voice-chat.css    # 클라이언트 — 마이크 버튼 + 녹음 애니메이션 스타일
```

## 의존성

| 구분 | 패키지 | 용도 |
|------|--------|------|
| 서버 | `msedge-tts` | Microsoft Edge Neural TTS 엔진 |
| 클라이언트 | Web Speech API (브라우저 내장) | 음성 인식 (STT) |

## 서버: `router.js`

`createVoiceRouter(options)` 함수를 export. Express 앱에 마운트하면 `POST /api/tts` 엔드포인트가 추가된다.

### 옵션

| 키 | 타입 | 기본값 | 설명 |
|----|------|--------|------|
| `voice` | string | `"ko-KR-SunHiNeural"` | Edge TTS 음성 이름 |
| `rate` | string | `"+0%"` | 재생 속도 (예: `"+15%"`, `"-10%"`) |

### API

**`POST /api/tts`**

- Request: `{ "text": "읽을 텍스트" }`
- Response: `audio/mp3` 바이너리
- 에러: `400` (빈 텍스트), `500` (TTS 실패)

### 사용법

```js
import { createVoiceRouter } from "./skills/voice/router.js";

app.use(express.json()); // 필수: body parser
app.use(createVoiceRouter({ voice: "ko-KR-SunHiNeural", rate: "+15%" }));
```

## 클라이언트: `voice-chat.js`

`VoiceChat` 클래스를 export하는 ES Module. STT(음성→텍스트)와 TTS(텍스트→음성) 기능을 하나의 클래스로 제공한다.

### 생성자 옵션

| 키 | 타입 | 기본값 | 설명 |
|----|------|--------|------|
| `lang` | string | `"ko-KR"` | 음성 인식 언어 |
| `ttsEndpoint` | string | `"/api/tts"` | TTS API 엔드포인트 URL |

### 정적 속성

| 이름 | 타입 | 설명 |
|------|------|------|
| `VoiceChat.isSupported` | boolean | 브라우저가 Web Speech API를 지원하는지 여부 |

### 인스턴스 속성

| 이름 | 타입 | 설명 |
|------|------|------|
| `isRecording` | boolean | 현재 음성 인식 중인지 |
| `isSpeaking` | boolean | 현재 TTS 재생 중인지 |

### 콜백

| 이름 | 시그니처 | 설명 |
|------|----------|------|
| `onResult` | `(text: string) => void` | 음성 인식 최종 결과 |
| `onInterim` | `(text: string) => void` | 음성 인식 중간 결과 (실시간 표시용) |
| `onError` | `(message: string) => void` | 에러 메시지 (마이크 권한 거부, 네트워크 오류) |
| `onRecordingChange` | `(recording: boolean) => void` | 녹음 상태 변경 (UI 업데이트용) |

### 메서드

| 메서드 | 설명 |
|--------|------|
| `start()` | 음성 인식 시작. TTS 재생 중이면 재생 완료 후 자동 재시작 |
| `stop()` | 음성 인식 중지 |
| `speak(text)` | 텍스트를 TTS로 재생. 이전 재생은 자동 중지 |
| `stopSpeaking()` | TTS 재생 중지 |

### 동작 흐름

1. `start()` 호출 → 마이크 활성화 → `onRecordingChange(true)`
2. 사용자 음성 입력 → `onInterim(중간텍스트)` → `onResult(최종텍스트)`
3. 인식 세션 종료 시, `start()`로 시작했으면 자동 재시작 (continuous 모드)
4. TTS 재생 중에는 재시작 대기 → 재생 완료 후 자동 재시작
5. `stop()` 호출 → 자동 재시작 비활성화 → 인식 중지

### 사용법

```js
import { VoiceChat } from "/skills/voice/voice-chat.js";

const voice = new VoiceChat({ lang: "ko-KR" });

// 브라우저 미지원 처리
if (!VoiceChat.isSupported) {
  micBtn.disabled = true;
}

// 콜백 설정
voice.onResult = (text) => sendMessage(text);
voice.onInterim = (text) => { input.value = text; };
voice.onError = (msg) => showError(msg);
voice.onRecordingChange = (rec) => {
  micBtn.classList.toggle("recording", rec);
};

// 마이크 토글
micBtn.onclick = () => voice.isRecording ? voice.stop() : voice.start();

// AI 응답 음성 재생
voice.speak("안녕하세요!");
```

## 클라이언트: `voice-chat.css`

마이크 버튼 UI에 필요한 스타일. HTML에 `<link>`로 추가한다.

### 포함 클래스

| 클래스 | 설명 |
|--------|------|
| `.mic-btn` | 마이크 버튼 기본 스타일 (42x42 원형) |
| `.mic-btn:disabled` | 비활성 상태 (브라우저 미지원) |
| `.mic-btn.recording` | 녹음 중 스타일 (빨간색 + pulse 애니메이션) |
| `.browser-notice` | 브라우저 미지원 알림 텍스트 |

### 사용법

```html
<link rel="stylesheet" href="/skills/voice/voice-chat.css">
```

## 통합 예시 (새 프로젝트)

### 서버 (server.js)

```js
import express from "express";
import { createVoiceRouter } from "./skills/voice/router.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));
app.use("/skills", express.static("skills"));
app.use(createVoiceRouter({ voice: "ko-KR-SunHiNeural", rate: "+15%" }));

app.listen(3000);
```

### HTML

```html
<link rel="stylesheet" href="/skills/voice/voice-chat.css">

<button class="mic-btn" id="micBtn">🎤</button>

<script type="module" src="app.js"></script>
```

### 클라이언트 JS (app.js)

```js
import { VoiceChat } from "/skills/voice/voice-chat.js";

const micBtn = document.getElementById("micBtn");
const voice = new VoiceChat({ lang: "ko-KR" });

if (!VoiceChat.isSupported) micBtn.disabled = true;

voice.onResult = (text) => { /* 메시지 전송 처리 */ };
voice.onRecordingChange = (rec) => micBtn.classList.toggle("recording", rec);

micBtn.onclick = () => voice.isRecording ? voice.stop() : voice.start();
```

## 주의사항

- **HTTPS 필수**: Web Speech API는 `localhost` 또는 HTTPS에서만 동작
- **브라우저 지원**: Chrome, Edge 지원. Firefox/Safari는 미지원 또는 제한적
- **마이크 권한**: 첫 사용 시 브라우저가 권한 요청. 거부 시 `onError` 콜백 호출
- **정적 파일 서빙**: `app.use("/skills", express.static("skills"))` 필수
