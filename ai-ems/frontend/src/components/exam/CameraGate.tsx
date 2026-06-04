'use client';

import { useState } from 'react';
import { AlertTriangle, Camera, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CameraGateProps {
  onPermissionGranted: () => void;
  onPermissionDenied: () => void;
}

export default function CameraGate({ onPermissionGranted, onPermissionDenied }: CameraGateProps) {
  const [checking, setChecking] = useState(false);
  const [denied, setDenied] = useState(false);

  const requestCamera = async () => {
    setChecking(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getTracks().forEach((track) => track.stop());
      onPermissionGranted();
    } catch {
      setDenied(true);
      setChecking(false);
      onPermissionDenied();
    }
  };

  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto mb-4 h-16 w-16 text-red-500" />
          <h2 className="mb-2 text-xl font-bold text-slate-900">Webcam Access Required</h2>
          <p className="mb-4 text-sm text-slate-500">
            This exam requires webcam access for proctoring. Please allow camera access in your
            browser settings and refresh the page.
          </p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Refresh and Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-slate-800">
          <Camera className="h-10 w-10 text-white" />
        </div>
        <h2 className="mb-3 text-2xl font-bold text-white">Camera Permission Required</h2>
        <p className="mb-6 text-sm leading-relaxed text-slate-400">
          This examination uses browser-based camera proctoring throughout the session. No raw
          video is stored; only violation events and low-resolution snapshots are logged.
        </p>

        <div className="mb-6 space-y-2 rounded-xl bg-slate-800 p-4 text-left">
          {[
            'Face detection runs locally in your browser',
            'No raw video is transmitted or stored',
            'Only violation events are logged',
            'Your teacher monitors alerts in real time',
          ].map((point) => (
            <div key={point} className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-400" />
              <p className="text-xs text-slate-300">{point}</p>
            </div>
          ))}
        </div>

        <Button
          onClick={requestCamera}
          disabled={checking}
          className="h-12 w-full bg-white font-semibold text-slate-900 hover:bg-slate-100"
        >
          <Camera className="mr-2 h-5 w-5" />
          {checking ? 'Requesting Camera...' : 'Allow Camera and Enter Exam'}
        </Button>
      </div>
    </div>
  );
}
