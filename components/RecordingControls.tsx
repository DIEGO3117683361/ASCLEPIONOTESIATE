import React, { useState, useEffect } from 'react';
import { StopIcon } from './icons';

interface RecordingControlsProps {
  startTime: number;
  onStopRecording: () => void;
}

const formatTime = (timeInSeconds: number) => {
  const minutes = Math.floor(timeInSeconds / 60).toString().padStart(2, '0');
  const seconds = (timeInSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
};

const RecordingControls: React.FC<RecordingControlsProps> = ({ startTime, onStopRecording }) => {
  const [elapsedTime, setElapsedTime] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [startTime]);

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-6 bg-slate-100/70 backdrop-blur-xl rounded-full shadow-2xl border border-slate-200/50 p-3">
        <span className="text-slate-800 font-mono text-lg font-medium w-20 text-center">{formatTime(elapsedTime)}</span>
        <button 
          onClick={onStopRecording} 
          className="flex items-center justify-center w-16 h-16 bg-red-600 text-white rounded-full shadow-lg hover:bg-red-700 transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900/10 focus:ring-red-500"
          aria-label="Detener Grabación"
        >
          <StopIcon className="w-8 h-8"/>
        </button>
      </div>
    </div>
  );
};

export default RecordingControls;