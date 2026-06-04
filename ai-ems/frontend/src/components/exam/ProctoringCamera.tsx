'use client';

import { forwardRef, useImperativeHandle, useRef } from 'react';
import { useFaceProctoring } from '@/hooks/useFaceProctoring';

interface ProctoringCameraProps {
  enabled: boolean;
  onCheatEvent: (type: string, thumbnail?: string | null) => void;
  cheatCount: number;
}

export interface ProctoringCameraHandle {
  getVideoElement: () => HTMLVideoElement | null;
}

const ProctoringCamera = forwardRef<ProctoringCameraHandle, ProctoringCameraProps>(
  ({ enabled, onCheatEvent, cheatCount }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useImperativeHandle(ref, () => ({
      getVideoElement: () => videoRef.current,
    }));

    useFaceProctoring({
      videoRef,
      canvasRef,
      enabled,
      onCheatEvent,
    });

    return (
      <div className="fixed bottom-4 right-4 z-40">
        <div className={`relative overflow-hidden rounded-xl border-2 shadow-2xl transition-colors ${
          cheatCount > 0 ? 'border-red-500' : 'border-slate-600'
        }`}>
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            width={144}
            height={108}
            className="block h-28 w-36 bg-slate-900 object-cover"
          />
          <div className="absolute bottom-0 left-0 right-0 flex items-center gap-1.5 bg-gradient-to-t from-black/80 to-transparent px-2 py-1.5">
            <div className="h-1.5 w-1.5 flex-shrink-0 animate-pulse rounded-full bg-green-400" />
            <span className="text-[9px] font-semibold tracking-wider text-white">PROCTORED</span>
            {cheatCount > 0 && (
              <span className="ml-auto text-[9px] font-bold text-red-300">{cheatCount}</span>
            )}
          </div>
        </div>
        <canvas ref={canvasRef} width={320} height={240} className="hidden" />
      </div>
    );
  }
);

ProctoringCamera.displayName = 'ProctoringCamera';
export default ProctoringCamera;
