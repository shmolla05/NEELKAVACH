import { useState } from 'react';
import { CameraOff } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0F1E33] text-slate-300 ${className}`}
        role="img"
        aria-label={alt}
      >
        <CameraOff className="h-8 w-8 text-slate-400 mb-2" strokeWidth={1.6} />
        <span className="text-xs font-medium text-slate-200">
          {fallbackLabel || 'Camera feed unavailable'}
        </span>
        <span className="text-[11px] text-slate-400 mt-0.5">
          Check local asset or stream URL in Settings
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
