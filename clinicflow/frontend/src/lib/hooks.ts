import { useCallback, useEffect, useRef, useState } from "react";

import { getMode, type Mode } from "./api";

export function useMode(): Mode | null {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => {
    getMode().then(setMode);
  }, []);
  return mode;
}

/** Reads text aloud with the browser's own voice, word for word and at no cost. */
export function useReadAloud() {
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState(false);
  const supported = "speechSynthesis" in window;

  const stop = useCallback(() => {
    if (supported) speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const read = useCallback((parts: string[]) => {
    speechSynthesis.cancel();
    setError(false);
    setSpeaking(true);
    // One short utterance per part: some browsers cut long ones off.
    parts.forEach((part, i) => {
      const utterance = new SpeechSynthesisUtterance(part);
      utterance.lang = "en-US";
      utterance.onerror = (e) => {
        if (e.error === "canceled" || e.error === "interrupted") return;
        setSpeaking(false);
        setError(true);
      };
      if (i === parts.length - 1) utterance.onend = () => setSpeaking(false);
      speechSynthesis.speak(utterance);
    });
  }, []);

  useEffect(() => stop, [stop]);

  return { supported, speaking, error, read, stop };
}

export function useRecorder(onRecording: (recording: Blob) => void) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        onRecording(new Blob(chunks, { type: mr.mimeType || "audio/webm" }));
      };
      recorder.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setError("The microphone isn't available. Allow it in your browser, or type the dictation instead.");
    }
  };

  const stop = () => recorder.current?.stop();

  useEffect(
    () => () => {
      const mr = recorder.current;
      if (!mr || mr.state === "inactive") return;
      mr.onstop = null;
      mr.stop();
      mr.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  return { recording, error, start, stop };
}
