import {
  AudioModule,
  type RecordingOptions,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError, api } from '@/lib/api';

export const MAX_SECONDS = 60;
export const LEVEL_COUNT = 28;
const MIN_MILLIS = 700;
const TICK_MS = 80;
const SILENCE_DB = -55;
const LOUD_DB = -10;
const HOLD_HINT = 'Przytrzymaj mikrofon i mów, a potem puść, żeby wysłać.';

const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
};

export type DictationPhase = 'idle' | 'starting' | 'recording' | 'transcribing';

export interface DictationMessage {
  text: string;
  tone: 'hint' | 'error';
}

function level(metering: number | undefined): number {
  if (metering === undefined) return 0;
  return Math.min(1, Math.max(0, (metering - SILENCE_DB) / (LOUD_DB - SILENCE_DB)));
}

export function useDictation(onText: (text: string) => void) {
  const recorder = useAudioRecorder(OPTIONS);
  const [phase, setPhaseState] = useState<DictationPhase>('idle');
  const [message, setMessage] = useState<DictationMessage | null>(null);
  const [levels, setLevels] = useState<number[]>([]);
  const [millis, setMillis] = useState(0);
  const phaseRef = useRef<DictationPhase>('idle');
  const released = useRef(false);
  const prepared = useRef(false);
  const focused = useRef(false);

  const setPhase = useCallback((next: DictationPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const releaseAudio = () => setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);

  const prepare = useCallback(async () => {
    if (!focused.current || prepared.current || phaseRef.current !== 'idle') return;
    try {
      const permission = await AudioModule.getRecordingPermissionsAsync();
      if (!permission.granted || !focused.current) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      prepared.current = focused.current && phaseRef.current === 'idle';
    } catch {
      prepared.current = false;
    }
  }, [recorder]);

  const activate = useCallback(() => {
    focused.current = true;
    void prepare();
  }, [prepare]);

  const deactivate = useCallback(() => {
    focused.current = false;
    if (phaseRef.current === 'idle' && prepared.current) {
      prepared.current = false;
      void releaseAudio();
    }
  }, []);

  const start = useCallback(async () => {
    if (phaseRef.current !== 'idle') return;
    released.current = false;
    setMessage(null);
    setLevels([]);
    setMillis(0);
    if (prepared.current) {
      prepared.current = false;
      try {
        recorder.record();
        setPhase('recording');
        return;
      } catch {
        prepared.current = false;
      }
    }
    setPhase('starting');
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setMessage({
          text: 'Brak dostępu do mikrofonu. Włącz go w Ustawieniach telefonu.',
          tone: 'error',
        });
        setPhase('idle');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (released.current) {
        await releaseAudio();
        setMessage({ text: HOLD_HINT, tone: 'hint' });
        setPhase('idle');
        return;
      }
      recorder.record();
      setPhase('recording');
    } catch {
      await releaseAudio();
      setMessage({
        text: 'Nie udało się uruchomić nagrywania.',
        tone: 'error',
      });
      setPhase('idle');
    }
  }, [recorder, setPhase]);

  const finish = useCallback(
    async (discard: boolean) => {
      if (phaseRef.current === 'starting') {
        released.current = true;
        return;
      }
      if (phaseRef.current !== 'recording') return;
      const tooShort = recorder.getStatus().durationMillis < MIN_MILLIS;
      const transcribe = !discard && !tooShort;
      setPhase(transcribe ? 'transcribing' : 'idle');
      try {
        await recorder.stop();
        if (!focused.current) await releaseAudio();
        if (discard) return;
        if (tooShort) {
          setMessage({ text: HOLD_HINT, tone: 'hint' });
          return;
        }
        const uri = recorder.uri;
        if (!uri) throw new Error('recording has no uri');
        const { text } = await api.transcribe(uri);
        onText(text);
      } catch (err) {
        if (!(err instanceof ApiError)) console.warn('dictation failed', err);
        setMessage({
          text:
            err instanceof ApiError
              ? err.message
              : 'Nie udało się wysłać nagrania. Spróbuj ponownie.',
          tone: 'error',
        });
      } finally {
        setPhase('idle');
        void prepare();
      }
    },
    [recorder, onText, setPhase, prepare],
  );

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = setInterval(() => {
      const status = recorder.getStatus();
      setMillis(status.durationMillis);
      setLevels((prev) => [...prev, level(status.metering)].slice(-LEVEL_COUNT));
      if (status.durationMillis >= MAX_SECONDS * 1000) void finish(false);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [phase, recorder, finish]);

  return {
    phase,
    levels,
    seconds: Math.floor(millis / 1000),
    message,
    clearMessage: () => setMessage(null),
    activate,
    deactivate,
    start,
    stop: () => finish(false),
    cancel: () => finish(true),
  };
}
