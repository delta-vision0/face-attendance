import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { Button } from './Button';

export interface CameraRef {
  capture: () => string | null;
}

interface CameraProps {
  onCapture?: (imageSrc: string) => void;
  autoStart?: boolean;
}

export const Camera = forwardRef<CameraRef, CameraProps>(({ onCapture, autoStart = true }, ref) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>('');

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError('');
    } catch (err) {
      setError("Unable to access camera. Please check permissions.");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const captureImage = () => {
    if (!videoRef.current || !canvasRef.current) return null;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Draw video frame to canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      if (onCapture) onCapture(dataUrl);
      return dataUrl;
    }
    return null;
  };

  useImperativeHandle(ref, () => ({
    capture: captureImage
  }));

  useEffect(() => {
    if (autoStart) startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative w-full max-w-lg mx-auto bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-700">
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900 z-20 p-4 text-center">
          <p className="text-red-400">{error}</p>
          <Button onClick={startCamera} className="mt-4" variant="secondary">Retry</Button>
        </div>
      )}
      
      {!stream && !error && (
         <div className="absolute inset-0 flex items-center justify-center bg-slate-800 z-10">
           <p className="text-slate-400">Starting Camera...</p>
         </div>
      )}

      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        muted 
        className="w-full h-auto object-cover transform scale-x-[-1]" // Mirror effect
      />
      <canvas ref={canvasRef} className="hidden" />
      
      <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2">
        {!autoStart && !stream && <Button onClick={startCamera}>Start Camera</Button>}
      </div>
    </div>
  );
});

Camera.displayName = 'Camera';