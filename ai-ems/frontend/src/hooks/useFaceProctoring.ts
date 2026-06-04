'use client';

import { useCallback, useEffect, useRef } from 'react';

interface FaceProctoringOptions {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  enabled: boolean;
  onCheatEvent: (type: string, thumbnail?: string | null) => void;
}

export function useFaceProctoring({
  videoRef,
  canvasRef,
  enabled,
  onCheatEvent,
}: FaceProctoringOptions) {
  const detectionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDetectingRef = useRef(false);
  const modelsLoadedRef = useRef(false);
  const faceApiRef = useRef<any>(null);
  const headTurnFramesRef = useRef(0);
  const faceAbsentFramesRef = useRef(0);
  const lastEventTimeRef = useRef<Record<string, number>>({});
  const eventCooldownMs = 15000;
  const detectionDelayMs = 5000;

  const canFireEvent = useCallback((type: string) => {
    const now = Date.now();
    const last = lastEventTimeRef.current[type] || 0;
    if (now - last >= eventCooldownMs) {
      lastEventTimeRef.current[type] = now;
      return true;
    }
    return false;
  }, []);

  const captureThumbnail = useCallback((): string | null => {
    try {
      if (!canvasRef.current) return null;
      return canvasRef.current.toDataURL('image/jpeg', 0.3);
    } catch {
      return null;
    }
  }, [canvasRef]);

  const calculateYaw = useCallback((landmarks: any): number => {
    try {
      const positions = landmarks.positions;
      if (!positions || positions.length < 46) return 0;

      const noseTip = positions[30];
      const leftEye = positions[36];
      const rightEye = positions[45];
      const eyeMidX = (leftEye.x + rightEye.x) / 2;
      const eyeWidth = rightEye.x - leftEye.x;

      if (eyeWidth === 0) return 0;
      return ((noseTip.x - eyeMidX) / (eyeWidth / 2)) * 45;
    } catch {
      return 0;
    }
  }, []);

  const calculateBlurScore = useCallback((): number => {
    try {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return 999;

      const context = canvas.getContext('2d');
      if (!context) return 999;

      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const total = data.length / 4;
      let sum = 0;
      let sumSq = 0;

      for (let i = 0; i < data.length; i += 4) {
        const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        sum += gray;
        sumSq += gray * gray;
      }

      const mean = sum / total;
      return sumSq / total - mean * mean;
    } catch {
      return 999;
    }
  }, [canvasRef, videoRef]);

  const runDetection = useCallback(async () => {
    if (!faceApiRef.current || !videoRef.current || !modelsLoadedRef.current) return;
    if (isDetectingRef.current) return;

    isDetectingRef.current = true;
    const faceapi = faceApiRef.current;
    const video = videoRef.current;

    try {
      if (video.readyState < 2) return;

      const canvas = canvasRef.current;
      if (canvas) {
        const context = canvas.getContext('2d');
        context?.drawImage(video, 0, 0, canvas.width, canvas.height);
      }

      const detections = await faceapi
        .detectAllFaces(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
        .withFaceLandmarks();

      const thumbnail = captureThumbnail();

      if (detections.length === 0) {
        faceAbsentFramesRef.current += 1;
        headTurnFramesRef.current = 0;

        if (faceAbsentFramesRef.current >= 5 && canFireEvent('FACE_ABSENT')) {
          onCheatEvent('FACE_ABSENT', thumbnail);
          faceAbsentFramesRef.current = 0;
        }
      } else {
        faceAbsentFramesRef.current = 0;

        if (detections.length > 1 && canFireEvent('MULTIPLE_FACES')) {
          onCheatEvent('MULTIPLE_FACES', thumbnail);
        }

        const faceDetection = await faceapi.detectSingleFace(video, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 })).withFaceLandmarks();
        if (faceDetection && faceDetection.landmarks) {
          const yaw = calculateYaw(faceDetection.landmarks);
          if (Math.abs(yaw) > 30) {
            headTurnFramesRef.current += 1;
            if (headTurnFramesRef.current >= 3 && canFireEvent('HEAD_TURN')) {
              onCheatEvent('HEAD_TURN', thumbnail);
              headTurnFramesRef.current = 0;
            }
          } else {
            headTurnFramesRef.current = 0;
          }
        }
      }
    } catch {
      // Bad camera frames can happen; the next run will try again.
    } finally {
      isDetectingRef.current = false;
      if (enabled && modelsLoadedRef.current) {
        if (detectionTimeoutRef.current) clearTimeout(detectionTimeoutRef.current);
        detectionTimeoutRef.current = setTimeout(runDetection, detectionDelayMs);
      }
    }
  }, [videoRef, canvasRef, onCheatEvent, captureThumbnail, calculateYaw, calculateBlurScore, canFireEvent, enabled]);

  useEffect(() => {
    if (!enabled) return;

    let stream: MediaStream | null = null;
    let cancelled = false;
    const videoElement = videoRef.current;

    const initialise = async () => {
      try {
        const faceapi = await import('face-api.js');
        if (cancelled) return;

        faceApiRef.current = faceapi;
        await Promise.all([
          faceapi.loadSsdMobilenetv1Model('/models'),
          faceapi.loadFaceLandmarkModel('/models'),
        ]);

        if (cancelled) return;
        modelsLoadedRef.current = true;

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 320 },
            height: { ideal: 240 },
            facingMode: 'user',
          },
          audio: false,
        });

        if (videoElement) {
          videoElement.srcObject = stream;
          await videoElement.play();
        }

        detectionTimeoutRef.current = setTimeout(runDetection, detectionDelayMs);
      } catch (err: any) {
        if (err?.name === 'NotAllowedError' || err?.name === 'NotFoundError') {
          onCheatEvent('FACE_ABSENT', null);
        }
      }
    };

    initialise();

    return () => {
      cancelled = true;
      if (detectionTimeoutRef.current) clearTimeout(detectionTimeoutRef.current);
      if (stream) stream.getTracks().forEach((track) => track.stop());
      if (videoElement) videoElement.srcObject = null;
      modelsLoadedRef.current = false;
    };
  }, [enabled, onCheatEvent, runDetection, videoRef]);
}
