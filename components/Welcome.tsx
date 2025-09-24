import React from 'react';
import { PlusIcon } from './icons';

interface WelcomeProps {
    onNewNote: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({ onNewNote }) => {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="bg-white/30 backdrop-blur-2xl rounded-2xl border border-white/20 p-6 md:p-12 shadow-2xl max-w-2xl">
                <h1 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4">Bienvenido a ASCLEPIO Notes</h1>
                <p className="text-lg md:text-xl text-slate-700 mb-8">
                    Tu asistente inteligente para notas de voz. Transcribe, analiza y organiza tus pensamientos sin esfuerzo.
                </p>
                <button
                    onClick={onNewNote}
                    className="flex items-center gap-3 mx-auto px-8 py-4 bg-blue-600 text-white font-semibold rounded-xl shadow-lg hover:bg-blue-500 hover:shadow-blue-500/50 focus:outline-none focus:ring-4 focus:ring-offset-0 focus:ring-blue-500/50 transition-all duration-300"
                >
                    <PlusIcon className="w-6 h-6" />
                    Crea tu primera nota
                </button>
            </div>
        </div>
    );
};

export default Welcome;