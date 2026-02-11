const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export class VoiceChat {
  /** @type {boolean} */
  static isSupported = !!SpeechRecognition;

  /**
   * @param {{ lang?: string, ttsEndpoint?: string }} [options]
   */
  constructor(options = {}) {
    this.lang = options.lang || "ko-KR";
    this.ttsEndpoint = options.ttsEndpoint || "/api/tts";

    // STT state
    this.isRecording = false;
    this._wantRecording = false;
    this._recognition = null;

    // TTS state
    this.isSpeaking = false;
    this._audio = null;

    // Callbacks
    /** @type {((text: string) => void) | null} */
    this.onResult = null;
    /** @type {((interim: string) => void) | null} */
    this.onInterim = null;
    /** @type {((message: string) => void) | null} */
    this.onError = null;
    /** @type {((recording: boolean) => void) | null} */
    this.onRecordingChange = null;

    if (SpeechRecognition) {
      this._initRecognition();
    }
  }

  _initRecognition() {
    const recognition = new SpeechRecognition();
    recognition.lang = this.lang;
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.addEventListener("start", () => {
      this.isRecording = true;
      this.onRecordingChange?.(true);
    });

    recognition.addEventListener("result", (e) => {
      const last = e.results[e.results.length - 1];
      if (last.isFinal) {
        const text = last[0].transcript.trim();
        if (text) this.onResult?.(text);
      } else {
        this.onInterim?.(last[0].transcript);
      }
    });

    recognition.addEventListener("end", () => {
      this.isRecording = false;
      this.onRecordingChange?.(false);
      if (this._wantRecording) {
        const waitAndRestart = () => {
          if (this.isSpeaking) {
            setTimeout(waitAndRestart, 300);
          } else {
            this.start();
          }
        };
        waitAndRestart();
      }
    });

    recognition.addEventListener("error", (e) => {
      this.isRecording = false;
      this.onRecordingChange?.(false);

      const messages = {
        "not-allowed": "마이크 접근이 거부되었습니다. 브라우저 설정에서 마이크 권한을 허용해주세요.",
        network: "네트워크 오류로 음성 인식에 실패했습니다.",
      };

      const msg = messages[e.error];
      if (msg) {
        this._wantRecording = false;
        this.onError?.(msg);
      }
    });

    this._recognition = recognition;
  }

  // --- STT ---

  start() {
    if (!this._recognition) return;
    this._wantRecording = true;
    try {
      this._recognition.start();
    } catch {
      // already started
    }
  }

  stop() {
    if (!this._recognition) return;
    this._wantRecording = false;
    this._recognition.stop();
  }

  // --- TTS ---

  async speak(text) {
    this.stopSpeaking();
    try {
      const res = await fetch(this.ttsEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      this._audio = new Audio(url);
      this.isSpeaking = true;
      this._audio.addEventListener("ended", () => {
        this.isSpeaking = false;
        URL.revokeObjectURL(url);
      });
      this._audio.addEventListener("error", () => {
        this.isSpeaking = false;
        URL.revokeObjectURL(url);
      });
      this._audio.play();
    } catch {
      this.isSpeaking = false;
    }
  }

  stopSpeaking() {
    if (this._audio) {
      this._audio.pause();
      this._audio = null;
    }
    this.isSpeaking = false;
  }
}
