import React, { useState } from 'react';
import { MicIcon, XIcon } from './icons';

interface MicrophoneSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  devices: MediaDeviceInfo[];
  onSelect: (deviceId: string) => void;
}

const MicrophoneSelector: React.FC<MicrophoneSelectorProps> = ({ isOpen, onClose, devices, onSelect }) => {
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(devices[0]?.deviceId || '');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (selectedDeviceId) {
      onSelect(selectedDeviceId);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white/70 backdrop-blur-xl border border-white/30 rounded-2xl shadow-2xl w-full max-w-md flex flex-col transform transition-all duration-300 scale-95 opacity-0 animate-fade-in-scale"
        onClick={(e) => e.stopPropagation()}
        style={{ animationFillMode: 'forwards' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <MicIcon className="w-6 h-6 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Seleccionar Micrófono</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-600">
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
            <label htmlFor="mic-select" className="block text-sm font-medium text-slate-700">Elige un dispositivo de entrada:</label>
            <select
                id="mic-select"
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="block w-full px-3 py-2 bg-white/50 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            >
                {devices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                        {device.label || `Micrófono ${devices.indexOf(device) + 1}`}
                    </option>
                ))}
            </select>
            <p className="text-xs text-slate-500">
                Asegúrate de haber concedido los permisos de micrófono en tu navegador.
            </p>
        </div>
        
        {/* Footer */}
        <div className="p-4 bg-slate-50/50 border-t border-slate-200/80 flex justify-end">
            <button
                onClick={handleSubmit}
                className="px-6 py-2 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
            >
                Confirmar y Grabar
            </button>
        </div>
      </div>
       <style>{`
        @keyframes fade-in-scale {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fade-in-scale {
          animation: fade-in-scale 0.2s ease-out;
        }
      `}</style>
    </div>
  );
};

export default MicrophoneSelector;
