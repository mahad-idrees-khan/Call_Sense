import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  FiMic,
  FiMicOff,
  FiPhoneOff,
  FiVolume2,
  FiVolumeX,
  FiPause,
  FiPlay,
  FiDisc,
  FiMessageSquare,
  FiWifi,
  FiGrid,
} from "react-icons/fi";
import { FaSignal, FaBatteryFull } from "react-icons/fa";
import { VOICE_API_BASE, appendDemoCallLog } from "../utils/demoStore";
import "./PhoneCallModal.css";

const VOICE_QUERY_URL = `${VOICE_API_BASE}/api/voice/query`;
const GREETING_URL = `${VOICE_API_BASE}/api/voice/greeting`;
const GOODBYE_URL = `${VOICE_API_BASE}/api/voice/goodbye`;

// VAD & Echo-Aware Barge-In Constants
const SILENCE_SEND_MS = 1000; // Wait 1.0s of silence after speech before auto-sending
const MAX_UTTERANCE_MS = 15000; // Safety cap for continuous speech
const POST_AI_GUARD_MS = 350; // Short echo decay guard after AI finishes naturally
const CALIBRATION_MS = 250; // Quick ambient noise sample (clamped so voice never poisons it)
const BARGE_IN_CALIB_MS = 450; // Learn speaker->mic echo ratio at start of AI speech
const BARGE_IN_GUARD_MS = 550; // Minimum AI playback before allowing user interruption
const MIN_SPEECH_PEAK_RMS = 0.018; // Allow normal conversational volume, reject dead silence
const IDLE_RECORDER_RECYCLE_MS = 7000; // Recycle silent MediaRecorder only during true quiet
const IDLE_HANGUP_MS = 35000; // Polite hangup after 35s of complete silence

const DEFAULT_GREETING_URDU =
  "السلام علیکم! میں کال سینس اے آئی موبائل ریپیرنگ سپورٹ سے بات کر رہی ہوں۔ بتائیے آپ کے موبائل کے حوالے سے کیا مدد کر سکتی ہوں؟";

function base64ToArrayBuffer(base64Data) {
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function computeTimeDomainRms(analyser, buffer) {
  analyser.getByteTimeDomainData(buffer);
  let sqSum = 0;
  for (let i = 0; i < buffer.length; i++) {
    const centered = (buffer[i] - 128) / 128;
    sqSum += centered * centered;
  }
  return Math.sqrt(sqSum / buffer.length);
}

export default function PhoneCallModal({ isOpen, onClose, userName = "Customer" }) {
  // Call States: 'connecting' | 'listening' | 'processing' | 'speaking' | 'on_hold' | 'idle'
  const [callState, setCallState] = useState("connecting");
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isRecordingCall, setIsRecordingCall] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showKeypad, setShowKeypad] = useState(false);
  const [dialedDigits, setDialedDigits] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);

  const [subtitles, setSubtitles] = useState({
    user: "",
    ai: DEFAULT_GREETING_URDU,
    intentInfo: "",
    latencySec: null,
  });
  const [audioLevel, setAudioLevel] = useState(0);

  // Conversation & call telemetry refs
  const historyRef = useRef([]);
  const lastMetaRef = useRef(null);
  const callDurationRef = useRef(0);
  const turnCountRef = useRef(0);

  // Audio & lifecycle refs
  const isCallActiveRef = useRef(false);
  const abortControllerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);
  const micModeRef = useRef(null); // 'media' (speaker/recordable) | 'call' (AEC phone call)
  const audioContextRef = useRef(null);
  const micSourceRef = useRef(null);
  const micAnalyserRef = useRef(null);
  const aiAnalyserRef = useRef(null);
  const vadIntervalRef = useRef(null);
  const greetingTimerRef = useRef(null);
  const postAiGuardTimerRef = useRef(null);
  const retryListenTimerRef = useRef(null);
  const endCallTimeoutRef = useRef(null);
  const currentAudioPlayerRef = useRef(null);
  const currentAudioUrlRef = useRef(null);
  const currentBufferSourceRef = useRef(null);
  const activeGainNodeRef = useRef(null);

  // Calibrated VAD & Echo-Reference Barge-In Refs
  const isSpeechDetectedRef = useRef(false);
  const speechFramesRef = useRef(0);
  const silenceFramesDuringOnsetRef = useRef(0);
  const totalSpeechMsRef = useRef(0);
  const maxSpeechRmsRef = useRef(0);
  const speechStartedAtRef = useRef(0);
  const lastSpeechAtRef = useRef(0);
  const listeningStartedAtRef = useRef(0);
  const recorderStartedAtRef = useRef(0);
  const skipCalibrationRef = useRef(false);
  const noiseRmsRef = useRef(0.012);
  const noiseBandRef = useRef(12);
  const calibRmsSumRef = useRef(0);
  const calibBandSumRef = useRef(0);
  const calibCountRef = useRef(0);

  // Barge-In & Speaker Echo Coupling Refs
  const speakingStartedAtRef = useRef(0);
  const bargeInFramesRef = useRef(0);
  const bargeInDipFramesRef = useRef(0);
  const echoRatioSumRef = useRef(0);
  const echoRatioCountRef = useRef(0);
  const echoGainRef = useRef(0.35);
  const isEndingCallRef = useRef(false);

  // Synchronous State Refs
  const callStateRef = useRef(callState);
  const isMutedRef = useRef(isMuted);
  const isOnHoldRef = useRef(isOnHold);
  const isSpeakerOnRef = useRef(isSpeakerOn);
  const startListeningTurnRef = useRef(null);
  const handleAudioBlobReadyRef = useRef(null);
  const sendUserAudioRef = useRef(null);
  const triggerIdleGoodbyeRef = useRef(null);
  const endCallRef = useRef(null);

  const updateCallState = useCallback((nextState) => {
    callStateRef.current = nextState;
    setCallState(nextState);
  }, []);

  const setMicTracksEnabled = useCallback((enabled) => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  // Release mic completely (used in Speaker/Media mode during AI playback so
  // mobile OS stays in normal Media mode instead of private phone-call mode, allowing screen recording)
  const releaseMicrophoneStream = useCallback(() => {
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onerror = null;
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {}
      micSourceRef.current = null;
    }
    micAnalyserRef.current = null;
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
          track.enabled = false;
        });
      } catch {}
      streamRef.current = null;
    }
    micModeRef.current = null;
  }, []);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isOnHoldRef.current = isOnHold;
  }, [isOnHold]);

  useEffect(() => {
    isSpeakerOnRef.current = isSpeakerOn;
    if (activeGainNodeRef.current) {
      activeGainNodeRef.current.gain.value = isSpeakerOn ? 1.0 : 0.0;
    }
    if (currentAudioPlayerRef.current) {
      currentAudioPlayerRef.current.muted = !isSpeakerOn;
      currentAudioPlayerRef.current.volume = isSpeakerOn ? 1.0 : 0.0;
    }
  }, [isSpeakerOn]);

  useEffect(() => {
    callDurationRef.current = callDuration;
  }, [callDuration]);

  // Timer loop for overall call duration
  useEffect(() => {
    if (!isOpen || isOnHold) return;
    const timer = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isOnHold]);

  // Immediately stop any active AI audio playback
  const stopAiPlayback = useCallback(() => {
    if (postAiGuardTimerRef.current) {
      clearTimeout(postAiGuardTimerRef.current);
      postAiGuardTimerRef.current = null;
    }
    if (endCallTimeoutRef.current) {
      clearTimeout(endCallTimeoutRef.current);
      endCallTimeoutRef.current = null;
    }
    isEndingCallRef.current = false;

    if (currentAudioPlayerRef.current) {
      try {
        currentAudioPlayerRef.current.onended = null;
        currentAudioPlayerRef.current.onerror = null;
        currentAudioPlayerRef.current.pause();
        currentAudioPlayerRef.current.src = "";
      } catch {}
      currentAudioPlayerRef.current = null;
    }

    if (currentAudioUrlRef.current) {
      try {
        URL.revokeObjectURL(currentAudioUrlRef.current);
      } catch {}
      currentAudioUrlRef.current = null;
    }

    if (currentBufferSourceRef.current) {
      try {
        currentBufferSourceRef.current.onended = null;
        currentBufferSourceRef.current.stop();
        currentBufferSourceRef.current.disconnect();
      } catch {}
      currentBufferSourceRef.current = null;
    }

    if (activeGainNodeRef.current) {
      try {
        activeGainNodeRef.current.disconnect();
      } catch {}
      activeGainNodeRef.current = null;
    }

    if (aiAnalyserRef.current) {
      try {
        aiAnalyserRef.current.disconnect();
      } catch {}
      aiAnalyserRef.current = null;
    }
  }, []);

  // Release all hardware, abort pending requests, and reset refs
  const teardownCallHardware = useCallback(() => {
    const hadTurns = turnCountRef.current > 0;
    if (hadTurns) {
      const meta = lastMetaRef.current || {};
      appendDemoCallLog({
        customer: userName,
        device: meta.device || "Mobile Device",
        issue: meta.issue || "Voice Support",
        intent: Array.isArray(meta.intents) ? meta.intents.join(", ") : "general_inquiry",
        duration: formatDuration(callDurationRef.current),
        status: "Completed",
      });
      turnCountRef.current = 0;
      lastMetaRef.current = null;
    }

    isCallActiveRef.current = false;
    historyRef.current = [];

    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch {}
      abortControllerRef.current = null;
    }

    [
      greetingTimerRef,
      postAiGuardTimerRef,
      retryListenTimerRef,
      endCallTimeoutRef,
    ].forEach((ref) => {
      if (ref.current) {
        clearTimeout(ref.current);
        ref.current = null;
      }
    });

    isEndingCallRef.current = false;

    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }

    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onerror = null;
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch (e) {
        console.warn("MediaRecorder stop error:", e);
      }
      mediaRecorderRef.current = null;
    }

    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {}
      micSourceRef.current = null;
    }

    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
          track.enabled = false;
        });
      } catch (e) {
        console.warn("Audio tracks release error:", e);
      }
      streamRef.current = null;
    }
    micModeRef.current = null;

    stopAiPlayback();

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close().catch(() => {});
      } catch {}
      audioContextRef.current = null;
      micAnalyserRef.current = null;
    }

    audioChunksRef.current = [];
    isSpeechDetectedRef.current = false;
    speechFramesRef.current = 0;
    silenceFramesDuringOnsetRef.current = 0;
    totalSpeechMsRef.current = 0;
    maxSpeechRmsRef.current = 0;
    speechStartedAtRef.current = 0;
    bargeInFramesRef.current = 0;
    bargeInDipFramesRef.current = 0;
    setIsUserSpeaking(false);
    setAudioLevel(0);
    setShowKeypad(false);
    setDialedDigits("");
    setErrorBanner("");
    updateCallState("idle");
    setCallDuration(0);
  }, [stopAiPlayback, updateCallState, userName]);

  const endCall = useCallback(() => {
    teardownCallHardware();
    onClose();
  }, [teardownCallHardware, onClose]);

  endCallRef.current = endCall;

  // Stop current user utterance and send it automatically to the New backend
  const sendUserAudio = useCallback(() => {
    if (
      !isCallActiveRef.current ||
      callStateRef.current !== "listening" ||
      isOnHoldRef.current
    ) {
      return;
    }

    const peakRms = maxSpeechRmsRef.current;
    const spokenMs = totalSpeechMsRef.current;

    isSpeechDetectedRef.current = false;
    speechFramesRef.current = 0;
    silenceFramesDuringOnsetRef.current = 0;
    totalSpeechMsRef.current = 0;
    maxSpeechRmsRef.current = 0;
    speechStartedAtRef.current = 0;
    setIsUserSpeaking(false);
    setAudioLevel(0);

    // Final anti-noise gate: discard dead-silent clips without calling Whisper
    if (peakRms < MIN_SPEECH_PEAK_RMS || spokenMs < 200) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.ondataavailable = null;
          mediaRecorderRef.current.stop();
        } catch {}
      }
      startListeningTurnRef.current?.({ skipCalibration: true });
      return;
    }

    // Pause mic during network/inference processing
    setMicTracksEnabled(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      updateCallState("processing");
      mediaRecorderRef.current.stop();
    }
  }, [setMicTracksEnabled, updateCallState]);

  sendUserAudioRef.current = sendUserAudio;

  // Initialize microphone + continuous 50ms Anti-Noise VAD + Echo-Reference Barge-In
  const ensureMicrophoneAndMonitor = useCallback(async () => {
    if (!isCallActiveRef.current) return false;

    const desiredMode = isSpeakerOnRef.current ? "media" : "call";

    try {
      if (
        !streamRef.current ||
        !streamRef.current.active ||
        micModeRef.current !== desiredMode
      ) {
        releaseMicrophoneStream();

        // Speaker ON => normal media conversation mode (echoCancellation: false keeps Android/iOS
        // in MODE_NORMAL media audio instead of private MODE_IN_COMMUNICATION so screen recording captures audio)
        const audioConstraints =
          desiredMode === "media"
            ? {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              }
            : {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              };

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
        });

        if (!isCallActiveRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }

        streamRef.current = stream;
        micModeRef.current = desiredMode;

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        let audioCtx = audioContextRef.current;
        if (!audioCtx || audioCtx.state === "closed") {
          audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;
        }
        if (audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.25;
        source.connect(analyser);
        micSourceRef.current = source;
        micAnalyserRef.current = analyser;
      }

      if (!vadIntervalRef.current && micAnalyserRef.current && audioContextRef.current) {
        const micAnalyser = micAnalyserRef.current;
        const freqBuffer = new Uint8Array(micAnalyser.frequencyBinCount);
        const micTimeBuffer = new Uint8Array(micAnalyser.fftSize);
        const aiTimeBuffer = new Uint8Array(512);
        const sampleRate = audioContextRef.current.sampleRate || 48000;
        const binHz = sampleRate / micAnalyser.fftSize;

        // Human speech band: 150Hz - 3400Hz (male & female fundamentals + formants)
        const speechMinBin = Math.max(1, Math.floor(150 / binHz));
        const speechMaxBin = Math.min(freqBuffer.length - 1, Math.ceil(3400 / binHz));
        // High-frequency hiss/rustle band: 4500Hz - 8000Hz
        const hissMinBin = Math.min(freqBuffer.length - 1, Math.floor(4500 / binHz));
        const hissMaxBin = Math.min(freqBuffer.length - 1, Math.ceil(8000 / binHz));

        vadIntervalRef.current = setInterval(() => {
          if (!isCallActiveRef.current || !micAnalyserRef.current) return;

          if (audioContextRef.current && audioContextRef.current.state === "suspended") {
            audioContextRef.current.resume().catch(() => {});
          }

          if (isOnHoldRef.current || isMutedRef.current) {
            speechFramesRef.current = 0;
            bargeInFramesRef.current = 0;
            isSpeechDetectedRef.current = false;
            setIsUserSpeaking(false);
            setAudioLevel(0);
            return;
          }

          const state = callStateRef.current;
          if (state !== "listening" && state !== "speaking") {
            speechFramesRef.current = 0;
            bargeInFramesRef.current = 0;
            setAudioLevel(0);
            return;
          }

          // 1. Measure Mic Time-Domain RMS + Speech-Band vs Hiss-Band Energy
          const micRms = computeTimeDomainRms(micAnalyserRef.current, micTimeBuffer);
          micAnalyserRef.current.getByteFrequencyData(freqBuffer);

          let speechSum = 0;
          let speechCount = 0;
          for (let i = speechMinBin; i <= speechMaxBin; i++) {
            speechSum += freqBuffer[i];
            speechCount += 1;
          }
          const speechBand = speechCount > 0 ? speechSum / speechCount : 0;

          let hissSum = 0;
          let hissCount = 0;
          for (let i = hissMinBin; i <= hissMaxBin; i++) {
            hissSum += freqBuffer[i];
            hissCount += 1;
          }
          const hissBand = hissCount > 0 ? hissSum / hissCount : 0;

          // Gentle speech spectral check (allows Urdu sibilants س/ش/چ while rejecting pure static)
          const looksLikeHumanVoice = speechBand > hissBand * 0.7 || speechBand > 24;
          const now = performance.now();

          // ====================================================================
          // MODE A: ECHO-REFERENCE BARGE-IN (Interrupt AI like ChatGPT / Gemini)
          // ====================================================================
          if (state === "speaking") {
            if (isEndingCallRef.current) return;

            const elapsedSpeaking = now - speakingStartedAtRef.current;
            const aiRms = aiAnalyserRef.current
              ? computeTimeDomainRms(aiAnalyserRef.current, aiTimeBuffer)
              : isSpeakerOnRef.current
              ? 0.05
              : 0.0;

            // Step 1: Learn actual speaker->mic echo ratio during initial 450ms
            if (elapsedSpeaking < BARGE_IN_CALIB_MS) {
              if (aiRms > 0.015) {
                const sampleRatio = Math.min(1.6, Math.max(0.05, micRms / aiRms));
                echoRatioSumRef.current += sampleRatio;
                echoRatioCountRef.current += 1;
                echoGainRef.current = echoRatioSumRef.current / echoRatioCountRef.current;
              }
              bargeInFramesRef.current = 0;
              bargeInDipFramesRef.current = 0;
              return;
            }

            if (elapsedSpeaking < BARGE_IN_GUARD_MS) return;

            // Step 2: Compare mic against BOTH room noise AND expected speaker echo
            const expectedEchoRms = isSpeakerOnRef.current
              ? aiRms * echoGainRef.current
              : 0;
            const bargeInRmsThreshold = Math.max(
              0.045,
              noiseRmsRef.current * 3.0 + 0.025,
              expectedEchoRms * 2.1 + 0.024
            );
            const bargeInBandThreshold = Math.max(22, noiseBandRef.current + 15);

            const isRealInterruption =
              micRms > bargeInRmsThreshold &&
              speechBand > bargeInBandThreshold &&
              looksLikeHumanVoice;

            if (isRealInterruption) {
              bargeInFramesRef.current += 1;
              bargeInDipFramesRef.current = 0;

              // Sustained 300ms (6 frames) of real human voice interrupts AI cleanly
              if (bargeInFramesRef.current >= 6) {
                bargeInFramesRef.current = 0;
                bargeInDipFramesRef.current = 0;
                stopAiPlayback();
                startListeningTurnRef.current?.({
                  skipCalibration: true,
                  preDetectedSpeech: true,
                });
              }
            } else {
              // Allow 1-frame consonant dip without losing real interruption
              bargeInDipFramesRef.current += 1;
              if (bargeInDipFramesRef.current >= 2) {
                bargeInFramesRef.current = 0;
                // Slowly refine echo ratio when user is NOT interrupting
                if (aiRms > 0.02 && micRms < bargeInRmsThreshold * 0.85) {
                  const ratio = Math.min(1.6, Math.max(0.05, micRms / aiRms));
                  echoGainRef.current = echoGainRef.current * 0.92 + ratio * 0.08;
                }
              }
            }
            return;
          }

          // ====================================================================
          // MODE B: RESPONSIVE LISTENING VAD (Never poisoned by early user speech)
          // ====================================================================
          const elapsedListening = now - listeningStartedAtRef.current;

          if (!skipCalibrationRef.current && elapsedListening < CALIBRATION_MS) {
            // Only calibrate on quiet frames so speaking immediately never raises noise floor
            if (micRms < 0.028) {
              calibRmsSumRef.current += micRms;
              calibBandSumRef.current += speechBand;
              calibCountRef.current += 1;
              noiseRmsRef.current = Math.min(
                0.022,
                Math.max(0.004, calibRmsSumRef.current / calibCountRef.current)
              );
              noiseBandRef.current = Math.min(
                20,
                Math.max(4, calibBandSumRef.current / calibCountRef.current)
              );
            }
            setAudioLevel(0);
            return;
          }

          // Visual wave bar scaled cleanly above ambient noise floor
          const visualLevel = Math.max(
            0,
            Math.min(100, Math.round(((micRms - noiseRmsRef.current) / 0.065) * 100))
          );
          setAudioLevel(visualLevel);

          // Responsive dual-gate for normal conversational laptop mic volume
          const rmsThreshold = Math.max(0.014, noiseRmsRef.current * 1.9 + 0.008);
          const bandThreshold = Math.max(12, noiseBandRef.current + 8);
          const isVoiceFrame =
            (micRms > rmsThreshold && speechBand > bandThreshold && looksLikeHumanVoice) ||
            micRms > Math.max(0.032, noiseRmsRef.current * 2.8);

          if (isVoiceFrame) {
            speechFramesRef.current += 1;
            silenceFramesDuringOnsetRef.current = 0;
            totalSpeechMsRef.current += 50;
            if (micRms > maxSpeechRmsRef.current) {
              maxSpeechRmsRef.current = micRms;
            }
            lastSpeechAtRef.current = now;

            // 200ms (4 frames) onset -> responsive to natural Urdu speech
            if (speechFramesRef.current >= 4 && totalSpeechMsRef.current >= 200) {
              if (!isSpeechDetectedRef.current) {
                isSpeechDetectedRef.current = true;
                speechStartedAtRef.current = now;
                setIsUserSpeaking(true);
              }
            }

            if (
              isSpeechDetectedRef.current &&
              speechStartedAtRef.current > 0 &&
              now - speechStartedAtRef.current >= MAX_UTTERANCE_MS
            ) {
              sendUserAudioRef.current?.();
            }
          } else {
            if (!isSpeechDetectedRef.current) {
              silenceFramesDuringOnsetRef.current += 1;
              if (silenceFramesDuringOnsetRef.current >= 3) {
                speechFramesRef.current = 0;
                totalSpeechMsRef.current = 0;
                maxSpeechRmsRef.current = 0;
              }
              // Only adapt noise floor on genuinely quiet frames (clamped so it never goes deaf)
              if (micRms < 0.025) {
                noiseRmsRef.current = Math.min(
                  0.022,
                  Math.max(0.004, noiseRmsRef.current * 0.94 + micRms * 0.06)
                );
                noiseBandRef.current = Math.min(
                  20,
                  Math.max(4, noiseBandRef.current * 0.94 + speechBand * 0.06)
                );
              }
            }

            if (
              isSpeechDetectedRef.current &&
              now - lastSpeechAtRef.current >= SILENCE_SEND_MS
            ) {
              sendUserAudioRef.current?.();
            } else if (
              !isSpeechDetectedRef.current &&
              !isEndingCallRef.current &&
              listeningStartedAtRef.current > 0 &&
              elapsedListening >= IDLE_HANGUP_MS
            ) {
              triggerIdleGoodbyeRef.current?.();
            } else if (
              !isSpeechDetectedRef.current &&
              speechFramesRef.current === 0 &&
              micRms < rmsThreshold * 0.8 &&
              recorderStartedAtRef.current > 0 &&
              now - recorderStartedAtRef.current >= IDLE_RECORDER_RECYCLE_MS &&
              mediaRecorderRef.current &&
              mediaRecorderRef.current.state === "recording" &&
              streamRef.current
            ) {
              // Silently recycle MediaRecorder so long periods of silence are never uploaded to Whisper
              try {
                mediaRecorderRef.current.onstop = null;
                mediaRecorderRef.current.ondataavailable = null;
                mediaRecorderRef.current.stop();
              } catch {}
              audioChunksRef.current = [];
              const mimeOptions = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
                ? { mimeType: "audio/webm;codecs=opus" }
                : MediaRecorder.isTypeSupported("audio/webm")
                ? { mimeType: "audio/webm" }
                : undefined;
              const freshRecorder = new MediaRecorder(streamRef.current, mimeOptions);
              freshRecorder.ondataavailable = (e) => {
                if (isCallActiveRef.current && e.data && e.data.size > 0) {
                  audioChunksRef.current.push(e.data);
                }
              };
              freshRecorder.onstop = () => {
                if (!isCallActiveRef.current) {
                  audioChunksRef.current = [];
                  return;
                }
                const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
                handleAudioBlobReadyRef.current?.(audioBlob);
              };
              mediaRecorderRef.current = freshRecorder;
              recorderStartedAtRef.current = now;
              freshRecorder.start(200);
            }
          }
        }, 50);
      }

      return true;
    } catch (err) {
      console.error("Microphone initialization error:", err);
      setErrorBanner("Microphone access is required for voice calls.");
      return false;
    }
  }, [releaseMicrophoneStream, stopAiPlayback]);

  // Dual-Layer Audio Playback Engine with real-time AI output reference analyser
  const playBase64Audio = useCallback(
    async (base64Data, onEndedCallback) => {
      if (!isCallActiveRef.current) return;
      if (!base64Data) {
        onEndedCallback?.();
        return;
      }

      stopAiPlayback();

      // In Speaker Mode (normal media conversation), release the mic while AI speaks so
      // Android/iOS stays in normal Media mode (screen-recordable) and avoids speaker feedback
      if (isSpeakerOnRef.current) {
        releaseMicrophoneStream();
      } else {
        // Keep mic active (unless user muted) so echo-reference barge-in can hear interruptions
        setMicTracksEnabled(!isMutedRef.current);
      }

      bargeInFramesRef.current = 0;
      bargeInDipFramesRef.current = 0;
      echoRatioSumRef.current = 0;
      echoRatioCountRef.current = 0;
      speakingStartedAtRef.current = performance.now();
      updateCallState("speaking");

      let arrayBuffer;
      try {
        arrayBuffer = base64ToArrayBuffer(base64Data);
      } catch (err) {
        console.error("Invalid Base64 audio:", err);
        onEndedCallback?.();
        return;
      }

      let hasFinished = false;
      const finishPlayback = () => {
        if (hasFinished) return;
        hasFinished = true;
        stopAiPlayback();
        if (isCallActiveRef.current && !isOnHoldRef.current) {
          onEndedCallback?.();
        } else if (isCallActiveRef.current) {
          updateCallState("on_hold");
        }
      };

      const playWithHtmlAudio = async () => {
        try {
          const audioBlob = new Blob([arrayBuffer], { type: "audio/mpeg" });
          const audioUrl = URL.createObjectURL(audioBlob);
          currentAudioUrlRef.current = audioUrl;

          const player = new Audio(audioUrl);
          player.muted = !isSpeakerOnRef.current;
          player.volume = isSpeakerOnRef.current ? 1.0 : 0.0;
          currentAudioPlayerRef.current = player;

          player.onended = finishPlayback;
          player.onerror = finishPlayback;

          await player.play();
          return true;
        } catch (err) {
          console.error("HTML5 Audio fallback failed:", err);
          return false;
        }
      };

      // In Speaker Mode, prefer standard HTML5 <audio> media stream (OS Media channel,
      // fully recordable by mobile screen recorders instead of WebRTC/call audio routing)
      if (isSpeakerOnRef.current) {
        const played = await playWithHtmlAudio();
        if (played) return;
      }

      try {
        let ctx = audioContextRef.current;
        if (!ctx || ctx.state === "closed") {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          ctx = new AudioCtx();
          audioContextRef.current = ctx;
        }
        if (ctx.state === "suspended") {
          await ctx.resume();
        }

        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        if (!isCallActiveRef.current || callStateRef.current !== "speaking") return;

        const source = ctx.createBufferSource();
        source.buffer = decoded;

        const gainNode = ctx.createGain();
        gainNode.gain.value = isSpeakerOnRef.current ? 1.0 : 0.0;

        // Reference analyser measures AI speaker loudness live for echo-aware barge-in
        const aiAnalyser = ctx.createAnalyser();
        aiAnalyser.fftSize = 512;
        aiAnalyser.smoothingTimeConstant = 0.2;

        source.connect(gainNode);
        gainNode.connect(aiAnalyser);
        aiAnalyser.connect(ctx.destination);

        activeGainNodeRef.current = gainNode;
        aiAnalyserRef.current = aiAnalyser;
        currentBufferSourceRef.current = source;
        source.onended = finishPlayback;
        source.start(0);
      } catch (err) {
        console.warn("Web Audio decode failed, trying HTML5 Audio fallback:", err);
        const played = await playWithHtmlAudio();
        if (!played) finishPlayback();
      }
    },
    [releaseMicrophoneStream, setMicTracksEnabled, stopAiPlayback, updateCallState]
  );

  // Send captured turn audio + conversation history to New Backend (/api/voice/query)
  const handleAudioBlobReady = useCallback(
    async (blob) => {
      if (!isCallActiveRef.current) return;

      if (blob.size < 2400) {
        if (callStateRef.current !== "on_hold" && isCallActiveRef.current) {
          startListeningTurnRef.current?.({ skipCalibration: true });
        }
        return;
      }

      if (isSpeakerOnRef.current) {
        releaseMicrophoneStream();
      } else {
        setMicTracksEnabled(false);
      }
      updateCallState("processing");
      setErrorBanner("");

      const t0 = performance.now();

      try {
        const formData = new FormData();
        formData.append("file", blob, "voice_query.webm");
        formData.append("history", JSON.stringify(historyRef.current));

        abortControllerRef.current = new AbortController();

        const response = await fetch(VOICE_QUERY_URL, {
          method: "POST",
          body: formData,
          signal: abortControllerRef.current.signal,
        });

        if (!isCallActiveRef.current) return;

        const rawText = await response.text();
        let data;
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(`Invalid response from voice server (${response.status})`);
        }

        if (!response.ok) {
          throw new Error(data.detail || data.error || `Server error (${response.status})`);
        }

        const userText = (data.normalized_text || data.transcript || "").trim();

        // If Kaggle/backend flagged empty/silent audio, quietly resume listening
        if (data.empty_audio || !userText) {
          if (isCallActiveRef.current && !isOnHoldRef.current) {
            startListeningTurnRef.current?.({ skipCalibration: false });
          }
          return;
        }

        const uiTotalSec = Number(((performance.now() - t0) / 1000).toFixed(2));
        const aiReply = (data.response_urdu || "").trim();
        const shouldEndCall = Boolean(data.call_ended);

        if (userText && aiReply) {
          turnCountRef.current += 1;
          historyRef.current = [
            ...historyRef.current,
            { role: "user", content: userText },
            { role: "assistant", content: aiReply },
          ].slice(-6);

          lastMetaRef.current = {
            intents: data.intents || [],
            device: data.device || "unknown",
            issue: data.issue || "unknown",
            ticket_id: data.ticket_id || "unknown",
          };
        }

        setSubtitles({
          user: userText,
          ai: aiReply || "کال سینس جواب دے رہا ہے...",
          intentInfo: data.intent_info || "",
          latencySec: uiTotalSec,
        });

        isEndingCallRef.current = shouldEndCall;

        const onAiFinished = () => {
          if (!isCallActiveRef.current) return;
          if (shouldEndCall) {
            endCallTimeoutRef.current = setTimeout(() => {
              endCallRef.current?.();
            }, 500);
            return;
          }
          if (!isOnHoldRef.current) {
            postAiGuardTimerRef.current = setTimeout(() => {
              if (isCallActiveRef.current && !isOnHoldRef.current) {
                startListeningTurnRef.current?.({ skipCalibration: false });
              }
            }, POST_AI_GUARD_MS);
          }
        };

        if (data.audio_base64) {
          await playBase64Audio(data.audio_base64, onAiFinished);
        } else {
          setErrorBanner("TTS audio unavailable; continuing with captions.");
          onAiFinished();
        }
      } catch (err) {
        if (err.name === "AbortError" || !isCallActiveRef.current) {
          return;
        }
        console.error("Voice query failed:", err);
        setErrorBanner(
          err.message || `Could not reach voice backend (${VOICE_API_BASE}).`
        );
        retryListenTimerRef.current = setTimeout(() => {
          if (isCallActiveRef.current && !isOnHoldRef.current) {
            startListeningTurnRef.current?.({ skipCalibration: false });
          }
        }, 2000);
      }
    },
    [playBase64Audio, releaseMicrophoneStream, setMicTracksEnabled, updateCallState]
  );

  handleAudioBlobReadyRef.current = handleAudioBlobReady;

  // Start a new hands-free listening turn (optionally skipping calibration on barge-in)
  const startListeningTurn = useCallback(
    async ({ skipCalibration = false, preDetectedSpeech = false } = {}) => {
      if (!isCallActiveRef.current || isOnHoldRef.current) return;

      const micReady = await ensureMicrophoneAndMonitor();
      if (!micReady || !isCallActiveRef.current || !streamRef.current) {
        updateCallState("listening");
        return;
      }

      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.ondataavailable = null;
          mediaRecorderRef.current.stop();
        } catch {}
      }

      setMicTracksEnabled(!isMutedRef.current);

      const nowTs = performance.now();
      audioChunksRef.current = [];
      skipCalibrationRef.current = skipCalibration;
      isSpeechDetectedRef.current = preDetectedSpeech;
      speechFramesRef.current = preDetectedSpeech ? 6 : 0;
      silenceFramesDuringOnsetRef.current = 0;
      totalSpeechMsRef.current = preDetectedSpeech ? 350 : 0;
      maxSpeechRmsRef.current = preDetectedSpeech ? MIN_SPEECH_PEAK_RMS : 0;
      speechStartedAtRef.current = preDetectedSpeech ? nowTs : 0;
      calibRmsSumRef.current = 0;
      calibBandSumRef.current = 0;
      calibCountRef.current = 0;
      setIsUserSpeaking(preDetectedSpeech);

      lastSpeechAtRef.current = nowTs;
      listeningStartedAtRef.current = nowTs;
      recorderStartedAtRef.current = nowTs;

      const mimeOptions = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? { mimeType: "audio/webm;codecs=opus" }
        : MediaRecorder.isTypeSupported("audio/webm")
        ? { mimeType: "audio/webm" }
        : undefined;

      const mediaRecorder = new MediaRecorder(streamRef.current, mimeOptions);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (isCallActiveRef.current && e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (!isCallActiveRef.current) {
          audioChunksRef.current = [];
          return;
        }
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        handleAudioBlobReady(audioBlob);
      };

      mediaRecorder.start(200);
      updateCallState("listening");
    },
    [ensureMicrophoneAndMonitor, handleAudioBlobReady, setMicTracksEnabled, updateCallState]
  );

  startListeningTurnRef.current = startListeningTurn;

  // Polite Urdu goodbye if caller stays silent for IDLE_HANGUP_MS
  const triggerIdleGoodbye = useCallback(async () => {
    if (!isCallActiveRef.current || isEndingCallRef.current || isOnHoldRef.current) {
      return;
    }
    isEndingCallRef.current = true;
    setMicTracksEnabled(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.stop();
      } catch {}
    }

    const fallbackGoodbye = "جی بہت شکریہ کال کرنے کا، اپنا خیال رکھیے گا۔ اللہ حافظ!";
    setSubtitles((prev) => ({ ...prev, ai: fallbackGoodbye }));
    updateCallState("speaking");

    try {
      abortControllerRef.current = new AbortController();
      const response = await fetch(GOODBYE_URL, {
        signal: abortControllerRef.current.signal,
      });
      if (!isCallActiveRef.current) return;
      if (!response.ok) throw new Error("Goodbye fetch failed");

      const data = await response.json();
      if (!isCallActiveRef.current) return;

      if (data.text) {
        setSubtitles((prev) => ({ ...prev, ai: data.text }));
      }

      if (data.audio_base64) {
        await playBase64Audio(data.audio_base64, () => {
          endCallTimeoutRef.current = setTimeout(() => {
            endCallRef.current?.();
          }, 450);
        });
      } else {
        endCallTimeoutRef.current = setTimeout(() => {
          endCallRef.current?.();
        }, 800);
      }
    } catch {
      if (isCallActiveRef.current) {
        endCallTimeoutRef.current = setTimeout(() => {
          endCallRef.current?.();
        }, 500);
      }
    }
  }, [playBase64Audio, setMicTracksEnabled, updateCallState]);

  triggerIdleGoodbyeRef.current = triggerIdleGoodbye;

  // Play initial Urdu greeting (interruptible via echo-aware barge-in) and enter continuous loop
  const playGreetingAndStartCall = useCallback(async () => {
    if (!isCallActiveRef.current) return;

    try {
      // Only pre-open mic in private call mode; in Speaker Mode keep mic released
      // during greeting so Android/iOS stays in normal recordable Media mode
      if (!isSpeakerOnRef.current) {
        await ensureMicrophoneAndMonitor();
        if (!isCallActiveRef.current) return;
      }

      setSubtitles({
        user: "",
        ai: DEFAULT_GREETING_URDU,
        intentInfo: "",
        latencySec: null,
      });

      abortControllerRef.current = new AbortController();
      const response = await fetch(GREETING_URL, {
        signal: abortControllerRef.current.signal,
      });
      if (!isCallActiveRef.current) return;

      if (!response.ok) {
        throw new Error(`Greeting endpoint returned ${response.status}`);
      }

      const data = await response.json();
      if (!isCallActiveRef.current) return;

      if (data.text) {
        setSubtitles((prev) => ({ ...prev, ai: data.text }));
      }

      if (data.audio_base64) {
        await playBase64Audio(data.audio_base64, () => {
          if (isCallActiveRef.current && !isOnHoldRef.current) {
            postAiGuardTimerRef.current = setTimeout(() => {
              if (isCallActiveRef.current && !isOnHoldRef.current) {
                startListeningTurnRef.current?.({ skipCalibration: false });
              }
            }, POST_AI_GUARD_MS);
          }
        });
      } else {
        startListeningTurnRef.current?.({ skipCalibration: false });
      }
    } catch (err) {
      if (err.name === "AbortError" || !isCallActiveRef.current) return;
      console.warn("Greeting audio skipped, starting live listening:", err);
      setErrorBanner("Voice backend greeting unavailable — listening directly.");
      if (isCallActiveRef.current) {
        startListeningTurnRef.current?.({ skipCalibration: false });
      }
    }
  }, [ensureMicrophoneAndMonitor, playBase64Audio]);

  // Lifecycle effect triggered when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      isCallActiveRef.current = true;
      historyRef.current = [];
      lastMetaRef.current = null;
      turnCountRef.current = 0;
      noiseRmsRef.current = 0.012;
      noiseBandRef.current = 12;
      echoGainRef.current = 0.35;
      setCallDuration(0);
      setIsMuted(false);
      setIsOnHold(false);
      setShowKeypad(false);
      setDialedDigits("");
      setErrorBanner("");
      updateCallState("connecting");

      greetingTimerRef.current = setTimeout(() => {
        if (isCallActiveRef.current) {
          playGreetingAndStartCall();
        }
      }, 200);

      return () => {
        if (greetingTimerRef.current) {
          clearTimeout(greetingTimerRef.current);
          greetingTimerRef.current = null;
        }
      };
    } else {
      teardownCallHardware();
    }
  }, [isOpen, playGreetingAndStartCall, teardownCallHardware, updateCallState]);

  // Safety cleanup on unmount
  useEffect(() => {
    return () => {
      teardownCallHardware();
    };
  }, [teardownCallHardware]);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    isSpeechDetectedRef.current = false;
    speechFramesRef.current = 0;
    bargeInFramesRef.current = 0;
    setIsUserSpeaking(false);
    listeningStartedAtRef.current = performance.now();
    if (callStateRef.current === "listening" || callStateRef.current === "speaking") {
      setMicTracksEnabled(!nextMuted);
    }
  };

  const toggleHold = () => {
    if (isOnHold) {
      setIsOnHold(false);
      isOnHoldRef.current = false;
      startListeningTurn({ skipCalibration: false });
    } else {
      setIsOnHold(true);
      isOnHoldRef.current = true;
      updateCallState("on_hold");
      setIsUserSpeaking(false);
      setMicTracksEnabled(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
      stopAiPlayback();
    }
  };

  const toggleSpeaker = () => {
    const nextSpeaker = !isSpeakerOn;
    setIsSpeakerOn(nextSpeaker);
    isSpeakerOnRef.current = nextSpeaker;
    // Switch active mic constraints between normal Media mode (recordable) and VoIP call mode
    if (isCallActiveRef.current && callStateRef.current === "listening" && !isOnHoldRef.current) {
      releaseMicrophoneStream();
      startListeningTurn({ skipCalibration: false });
    }
  };

  const handleKeypadPress = (digit) => {
    setDialedDigits((prev) => (prev + digit).slice(-14));
  };

  if (!isOpen) return null;

  return (
    <div className="phone-overlay">
      <div className="phone-backdrop" onClick={endCall} />

      <div className="phone-device-frame">
        {/* Phone Notch / Speaker Island */}
        <div className="phone-island">
          <div className="phone-camera-dot" />
          <div className="phone-earpiece" />
        </div>

        {/* Top Status Bar */}
        <div className="phone-status-bar">
          <span className="phone-time">
            {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
          <div className="phone-status-icons">
            {isRecordingCall && (
              <span className="rec-badge">
                <span className="rec-dot" /> REC
              </span>
            )}
            <FaSignal className="status-icon" />
            <FiWifi className="status-icon" />
            <FaBatteryFull className="status-icon" />
          </div>
        </div>

        {/* In-Call Header & Avatar */}
        <div className="phone-call-header">
          <div className="caller-avatar-wrap">
            <div
              className={`caller-glow-ring ${
                callState === "speaking"
                  ? "ring--speaking"
                  : callState === "listening"
                  ? "ring--listening"
                  : ""
              }`}
            />
            <div className="caller-avatar">
              <span className="caller-avatar-initial">AI</span>
            </div>
          </div>

          <h2 className="caller-name">CallSense AI</h2>
          <p className="caller-subtitle">Urdu Voice Support</p>

          <div className="call-status-row">
            <span className={`call-status-pill pill--${callState}`}>
              {callState === "connecting" && "Connecting..."}
              {callState === "listening" &&
                (isMuted
                  ? "Microphone Muted"
                  : isUserSpeaking
                  ? "Hearing you..."
                  : "Listening to you...")}
              {callState === "processing" && "Thinking..."}
              {callState === "speaking" && "CallSense is speaking..."}
              {callState === "on_hold" && "Call On Hold"}
            </span>
          </div>

          <p className="call-duration">{formatDuration(callDuration)}</p>

          {/* Real-time Voice Wave Animation */}
          <div className="voice-wave-container">
            {[40, 70, 100, 60, 90, 50, 80, 100, 65, 45].map((height, i) => (
              <span
                key={i}
                className={`wave-bar ${
                  callState === "speaking"
                    ? "wave-bar--ai"
                    : callState === "listening" && audioLevel > 8
                    ? "wave-bar--active"
                    : ""
                }`}
                style={{
                  height:
                    callState === "listening" && audioLevel > 8
                      ? `${Math.max(12, Math.min(48, (audioLevel * height) / 70))}px`
                      : callState === "speaking"
                      ? `${Math.max(14, (height * 38) / 100)}px`
                      : "6px",
                  animationDelay: `${i * 0.08}s`,
                }}
              />
            ))}
          </div>

          {errorBanner && <div className="phone-error-banner">{errorBanner}</div>}

          {/* Live Urdu Captions */}
          {showSubtitles && !showKeypad && (
            <div className="phone-subtitles-card">
              <div className="subtitles-header-row">
                <p className="subtitles-label">Live Urdu Captions</p>
                {subtitles.latencySec !== null && (
                  <span className="subtitles-latency">{subtitles.latencySec}s</span>
                )}
              </div>
              {subtitles.user && (
                <p className="subtitles-user-text">آپ: {subtitles.user}</p>
              )}
              <p className="subtitles-text">{subtitles.ai}</p>
              {subtitles.intentInfo && (
                <p className="subtitles-intent-meta">{subtitles.intentInfo}</p>
              )}
            </div>
          )}
        </div>

        {/* Classic Telephone Keypad or 6-Button In-Call Controls */}
        {showKeypad ? (
          <div className="phone-keypad-wrap">
            <div className="phone-keypad-display">{dialedDigits || "Enter digits"}</div>
            <div className="phone-keypad-grid">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((key) => (
                <button
                  key={key}
                  type="button"
                  className="phone-keypad-key"
                  onClick={() => handleKeypadPress(key)}
                >
                  {key}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="phone-keypad-hide"
              onClick={() => setShowKeypad(false)}
            >
              Hide Keypad
            </button>
          </div>
        ) : (
          <div className="phone-controls-grid">
            {/* Mute */}
            <button
              type="button"
              className={`phone-ctrl-btn ${isMuted ? "active" : ""}`}
              onClick={toggleMute}
              aria-label="Mute"
            >
              <div className="phone-ctrl-icon">{isMuted ? <FiMicOff /> : <FiMic />}</div>
              <span className="phone-ctrl-label">{isMuted ? "Unmute" : "Mute"}</span>
            </button>

            {/* Keypad */}
            <button
              type="button"
              className={`phone-ctrl-btn ${showKeypad ? "active" : ""}`}
              onClick={() => setShowKeypad(true)}
              aria-label="Keypad"
            >
              <div className="phone-ctrl-icon">
                <FiGrid />
              </div>
              <span className="phone-ctrl-label">Keypad</span>
            </button>

            {/* Speaker */}
            <button
              type="button"
              className={`phone-ctrl-btn ${isSpeakerOn ? "active" : ""}`}
              onClick={toggleSpeaker}
              aria-label="Speaker"
            >
              <div className="phone-ctrl-icon">
                {isSpeakerOn ? <FiVolume2 /> : <FiVolumeX />}
              </div>
              <span className="phone-ctrl-label">Speaker</span>
            </button>

            {/* Hold */}
            <button
              type="button"
              className={`phone-ctrl-btn ${isOnHold ? "active" : ""}`}
              onClick={toggleHold}
              aria-label="Hold"
            >
              <div className="phone-ctrl-icon">{isOnHold ? <FiPlay /> : <FiPause />}</div>
              <span className="phone-ctrl-label">{isOnHold ? "Unhold" : "Hold"}</span>
            </button>

            {/* Call Recording Indicator */}
            <button
              type="button"
              className={`phone-ctrl-btn ${isRecordingCall ? "active" : ""}`}
              onClick={() => setIsRecordingCall((p) => !p)}
              aria-label="Record Call"
            >
              <div className="phone-ctrl-icon">
                <FiDisc />
              </div>
              <span className="phone-ctrl-label">
                {isRecordingCall ? "Recording" : "Record"}
              </span>
            </button>

            {/* Captions Toggle */}
            <button
              type="button"
              className={`phone-ctrl-btn ${showSubtitles ? "active" : ""}`}
              onClick={() => setShowSubtitles((p) => !p)}
              aria-label="Captions"
            >
              <div className="phone-ctrl-icon">
                <FiMessageSquare />
              </div>
              <span className="phone-ctrl-label">Captions</span>
            </button>
          </div>
        )}

        {/* End Call Button */}
        <div className="phone-end-call-wrap">
          <button
            type="button"
            className="phone-end-call-btn"
            onClick={endCall}
            aria-label="End Call"
          >
            <FiPhoneOff className="end-call-icon" />
          </button>
          <span className="end-call-label">End Call</span>
        </div>

        {/* Bottom Home Indicator */}
        <div className="phone-home-indicator" />
      </div>
    </div>
  );
}
