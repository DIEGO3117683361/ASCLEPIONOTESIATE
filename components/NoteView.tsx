import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Conversation, ChatMessage } from '../types';
import { processTextWithAI, processClinicalHistoryWithAI, summarizeTextWithAI } from '../services/aiProcessor';
import { generateNotePDF } from '../services/pdfGenerator';
import { MicIcon, StopIcon, UploadIcon, BrainCircuitIcon, TrashIcon, XIcon, DocumentChartBarIcon, ArrowDownTrayIcon } from './icons';
import Loader from './Loader';
import AudioVisualizer from './AudioVisualizer';
import RecordingControls from './RecordingControls';
import ChatModal from './ChatModal';
import MicrophoneSelector from './MicrophoneSelector';


// Extend the window object for speech recognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface NoteViewProps {
  conversation: Conversation;
  updateConversation: (conversation: Conversation) => void;
  deleteConversation: (id: string) => void;
}

const getSpeechRecognitionErrorText = (error: string): string => {
    switch (error) {
        case 'no-speech':
            return "No se detectó voz. Intenta hablar más claro o acércate al micrófono.";
        case 'audio-capture':
            return "No se pudo acceder al micrófono. Asegúrate de que no esté siendo usado por otra aplicación.";
        case 'not-allowed':
        case 'service-not-allowed':
            return "Permiso para transcripción denegado. Revisa la configuración de permisos de tu navegador para este sitio.";
        case 'network':
            return "Error de red. La transcripción en vivo requiere una conexión a internet.";
        default:
            return `Ocurrió un error inesperado en la transcripción (${error}).`;
    }
};

const NoteView: React.FC<NoteViewProps> = ({ conversation, updateConversation, deleteConversation }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('transcription');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const [recordingStartTime, setRecordingStartTime] = useState<number | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isMicSelectorOpen, setIsMicSelectorOpen] = useState(false);
  const [availableMics, setAvailableMics] = useState<MediaDeviceInfo[]>([]);


  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRecognitionRef = useRef<any | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userStoppedRecordingRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const audioStreamRef = useRef<MediaStream | null>(null);
  const confirmDeleteTimeoutRef = useRef<number | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (confirmDeleteTimeoutRef.current) {
        clearTimeout(confirmDeleteTimeoutRef.current);
      }
    };
  }, []);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const defaultName = conversation.type === 'speech' ? 'New Note' : 'New Clinical History';
    updateConversation({ ...conversation, name: e.target.value || defaultName });
  };
  
  const stopRecording = useCallback(() => {
    userStoppedRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
    }
    if (speechRecognitionRef.current) {
        try {
            speechRecognitionRef.current.stop();
        } catch (e) {
            console.warn("No se pudo detener el reconocimiento de voz, puede que ya se haya detenido.", e);
        }
    }
    audioStreamRef.current?.getTracks().forEach(track => track.stop());
    audioStreamRef.current = null;

    setAudioStream(null);
    setIsRecording(false);
    setRecordingStartTime(null);
  }, []);
  
  useEffect(() => {
    // Cleanup on unmount
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  const startRecording = async (deviceId: string) => {
    let stream: MediaStream | null = null; 
    
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: deviceId } } });
      audioStreamRef.current = stream;
      
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
          throw new Error("API de Reconocimiento de Voz no compatible.");
      }

      setAudioStream(stream);
      setIsRecording(true);
      setError(null);
      setRecordingStartTime(Date.now());
      userStoppedRecordingRef.current = false;
      finalTranscriptRef.current = conversation.transcription || '';
      setLiveTranscript(finalTranscriptRef.current);
      
      speechRecognitionRef.current = new SpeechRecognition();
      speechRecognitionRef.current.continuous = true;
      speechRecognitionRef.current.interimResults = true;
      speechRecognitionRef.current.lang = 'es-ES';

      speechRecognitionRef.current.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscriptRef.current += event.results[i][0].transcript + ' ';
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        setLiveTranscript(finalTranscriptRef.current + interim);
      };
      
      speechRecognitionRef.current.onerror = (event: any) => {
        // Errors like 'no-speech' and 'network' are often recoverable by the browser's API.
        // We log them for debugging but don't stop the recording, as the 'onend' event,
        // which fires shortly after, will handle restarting the service.
        const recoverableErrors = ['no-speech', 'network'];
        if (recoverableErrors.includes(event.error)) {
          console.warn(`Speech recognition error: ${event.error}. The service will attempt to restart automatically.`);
          return;
        }

        // For other, non-recoverable errors, we stop the recording and inform the user.
        console.error("Critical SpeechRecognition Error:", event.error);
        const errorMessage = getSpeechRecognitionErrorText(event.error);
        setError(`${errorMessage} La grabación se ha detenido.`);
        stopRecording();
      };


      speechRecognitionRef.current.onend = () => {
          if (userStoppedRecordingRef.current || mediaRecorderRef.current?.state !== 'recording') {
            return;
          }
          try {
              // Attempt to restart the recognition service. This is key for long recordings.
              speechRecognitionRef.current.start();
          } catch (e) {
              console.error("No se pudo reiniciar el reconocimiento de voz", e);
              setError("La transcripción se detuvo. Puedes seguir grabando el audio.");
          }
      }

      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        updateConversation({ ...conversation, audioUrl, transcription: finalTranscriptRef.current });
      };

      mediaRecorderRef.current.start();
      speechRecognitionRef.current.start();

    } catch (err) {
      console.error("Error al iniciar la grabación:", err);
      let errorMessage = "Ocurrió un error inesperado al iniciar la grabación.";
      if (err instanceof Error) {
        // Error handling logic as before
      }
      setError(errorMessage);
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      audioStreamRef.current = null;
      setAudioStream(null);
      setIsRecording(false);
      setRecordingStartTime(null);
    }
  };
  
  const handlePrepareRecording = async () => {
    setError(null);
    try {
      // Request permission first to get device labels.
      const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tempStream.getTracks().forEach(track => track.stop());

      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputDevices = devices.filter(device => device.kind === 'audioinput');

      if (audioInputDevices.length === 0) {
        setError("No se encontró ningún micrófono.");
        return;
      }
      
      if (audioInputDevices.length === 1) {
        // If only one mic, start recording immediately.
        startRecording(audioInputDevices[0].deviceId);
      } else {
        // If multiple mics, show the selector.
        setAvailableMics(audioInputDevices);
        setIsMicSelectorOpen(true);
      }
    } catch (err) {
      console.error("Error preparing recording:", err);
      let errorMessage = "No se pudo acceder al micrófono. Por favor, revisa los permisos del navegador.";
       if (err instanceof Error) {
        switch(err.name) {
            case 'NotAllowedError':
            case 'SecurityError':
                errorMessage = "Permiso para micrófono denegado. Por favor, habilita el acceso en la configuración del navegador.";
                break;
            case 'NotFoundError':
                errorMessage = "No se encontró un dispositivo de micrófono. Por favor, conecta un micrófono y vuelve a intentarlo.";
                break;
        }
      }
      setError(errorMessage);
    }
  };
  
  const handleMicSelected = (deviceId: string) => {
    setIsMicSelectorOpen(false);
    startRecording(deviceId);
  };


  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const audioUrl = URL.createObjectURL(file);
      updateConversation({ ...conversation, audioUrl, transcription: "La transcripción para archivos subidos debe ser provista manualmente." });
      setError(null);
    }
  };

  const handleProcessWithAI = async () => {
    if (!conversation.transcription) {
      setError("No hay transcripción para analizar.");
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      const results = conversation.type === 'clinical-history'
        ? await processClinicalHistoryWithAI(conversation.transcription)
        : await processTextWithAI(conversation.transcription);
        
      updateConversation({ ...conversation, aiResults: results });
      
      if (conversation.type === 'clinical-history') {
        setActiveTab('clinicalHistory');
      } else {
        setActiveTab('enhanced');
      }
    } catch (err: any) {
      setError(err.message || "Ocurrió un error desconocido durante el análisis con IA.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSummarizeWithAI = async () => {
    if (!conversation.transcription) {
      setError("No hay transcripción para resumir.");
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      const results = await summarizeTextWithAI(conversation.transcription);
      updateConversation({
        ...conversation,
        aiResults: { ...conversation.aiResults, summary: results.summary },
      });
      setActiveTab('summary');
    } catch (err: any) {
      setError(err.message || "Ocurrió un error desconocido durante la generación del resumen.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadPDF = () => {
    try {
      generateNotePDF(conversation);
    } catch (err) {
      console.error("Failed to generate PDF:", err);
      setError("No se pudo generar el PDF. Inténtalo de nuevo.");
    }
  };
  
  const handleChatHistoryUpdate = (newHistory: ChatMessage[]) => {
    updateConversation({ ...conversation, chatHistory: newHistory });
  }

  const handleStartDelete = () => {
    setIsConfirmingDelete(true);
    confirmDeleteTimeoutRef.current = window.setTimeout(() => {
      setIsConfirmingDelete(false);
    }, 5000); // 5 seconds to confirm
  };

  const handleCancelDelete = () => {
    setIsConfirmingDelete(false);
    if (confirmDeleteTimeoutRef.current) {
      clearTimeout(confirmDeleteTimeoutRef.current);
    }
  };

  const handleConfirmDelete = () => {
    if (confirmDeleteTimeoutRef.current) {
      clearTimeout(confirmDeleteTimeoutRef.current);
    }
    deleteConversation(conversation.id);
  };


  const TabButton = ({ id, label }: { id: string, label: string }) => (
    <button
        onClick={() => setActiveTab(id)}
        className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${activeTab === id ? 'bg-white/80 text-blue-600 shadow-md font-semibold' : 'text-slate-600 hover:bg-white/50'}`}
    >
        {label}
    </button>
  );

  return (
    <div className="flex-1 flex flex-col p-4 md:p-8 overflow-y-auto bg-white/30 backdrop-blur-2xl md:rounded-2xl border border-white/20 shadow-2xl md:m-4">
      <div className="flex justify-between items-start mb-6">
        <input
          type="text"
          value={conversation.name}
          onChange={handleNameChange}
          placeholder={conversation.type === 'speech' ? "Nota sin título" : "Historia Clínica sin título"}
          className="bg-transparent text-3xl md:text-4xl font-bold text-slate-900 border-none focus:ring-0 p-0 w-full placeholder-slate-400"
          disabled={isRecording}
        />
        {!isRecording &&
          <div className="flex-shrink-0 ml-4 flex items-center h-10">
            {!isConfirmingDelete ? (
              <button onClick={handleStartDelete} className="p-2 text-slate-500 hover:text-red-500 hover:bg-black/10 rounded-full transition-colors" aria-label="Eliminar nota">
                <TrashIcon className="w-5 h-5"/>
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-red-100/80 p-1 rounded-full border border-red-200/80 animate-fade-in">
                <span className="text-sm font-medium text-red-800 ml-2">¿Seguro?</span>
                <button onClick={handleConfirmDelete} className="px-3 py-1 bg-red-600 text-white text-xs font-bold rounded-full hover:bg-red-700 transition-colors">
                  Eliminar
                </button>
                <button onClick={handleCancelDelete} className="p-1.5 text-gray-600 hover:bg-black/10 rounded-full transition-colors" aria-label="Cancelar eliminación">
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        }
      </div>

      {error && <div className="bg-red-500/20 border border-red-500/30 text-red-800 px-4 py-3 rounded-lg mb-4">{error}</div>}

      {isProcessing && <Loader text="Procesando con IA..." />}

      {!isProcessing && (
        <>
            {isRecording ? (
                <>
                    <div className="flex-1 flex flex-col h-full bg-slate-100/50 text-slate-800 rounded-xl border border-slate-200/50 relative overflow-hidden">
                        <div className="absolute inset-0 -z-10 opacity-30">
                            {audioStream && <AudioVisualizer stream={audioStream} />}
                        </div>
                        <div className="flex-1 p-8 overflow-y-auto">
                            <p className="text-xl leading-relaxed whitespace-pre-wrap text-slate-800">
                            {liveTranscript || 'Comienza a hablar para ver la transcripción en vivo...'}
                            </p>
                        </div>
                    </div>
                    {recordingStartTime && (
                        <RecordingControls
                            startTime={recordingStartTime}
                            onStopRecording={stopRecording}
                        />
                    )}
                </>
            ) : (!conversation.audioUrl && !conversation.transcription) ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-6 p-10">
                    <button onClick={handlePrepareRecording} className="group flex flex-col items-center justify-center w-48 h-48 bg-blue-600/80 text-white rounded-full shadow-2xl shadow-blue-500/30 hover:bg-blue-600 hover:scale-105 transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-blue-500/50">
                        <MicIcon className="w-16 h-16 mb-2 group-hover:animate-pulse"/>
                        <span className="text-xl font-semibold">Grabar</span>
                    </button>
                    <div className="text-slate-500">o</div>
                    <button onClick={handleUploadClick} className="flex items-center gap-2 px-6 py-3 bg-slate-200/50 text-slate-700 font-medium rounded-lg hover:bg-slate-200/80 transition-colors">
                        <UploadIcon className="w-5 h-5" />
                        Subir archivo de audio
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="audio/*" className="hidden" />
                </div>
            ) : (
                <div className="space-y-6">
                    {conversation.audioUrl && (
                        <div>
                            <audio controls src={conversation.audioUrl} className="w-full"></audio>
                        </div>
                    )}
                    
                    {(conversation.transcription || conversation.aiResults) && (
                        <div className="flex items-center gap-4 flex-wrap">
                            {conversation.transcription && (
                                <>
                                    <button onClick={handleProcessWithAI} disabled={isProcessing} className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white font-semibold rounded-lg shadow-lg hover:bg-blue-500 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200">
                                        <BrainCircuitIcon className="w-5 h-5"/>
                                        Analizar con IA
                                    </button>
                                    <button onClick={handleSummarizeWithAI} disabled={isProcessing} className="flex items-center gap-2 px-5 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-lg hover:bg-green-500 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-200">
                                        <DocumentChartBarIcon className="w-5 h-5"/>
                                        Resumir con IA
                                    </button>
                                </>
                            )}
                            {conversation.aiResults && (
                                <button onClick={handleDownloadPDF} className="flex items-center gap-2 px-5 py-2 bg-purple-600 text-white font-semibold rounded-lg shadow-lg hover:bg-purple-500 transition-all duration-200">
                                    <ArrowDownTrayIcon className="w-5 h-5"/>
                                    Descargar PDF
                                </button>
                            )}
                        </div>
                    )}

                    <div className="space-y-4">
                        <div className="flex items-center gap-2 p-1.5 bg-slate-200/60 rounded-xl flex-wrap">
                            <TabButton id="transcription" label="Transcripción"/>
                            {conversation.aiResults?.summary && <TabButton id="summary" label="Resumen"/>}
                            {conversation.type === 'speech' && conversation.aiResults?.enhancedText && <TabButton id="enhanced" label="Texto Mejorado"/>}
                            {conversation.type === 'speech' && conversation.aiResults?.keyPoints && <TabButton id="points" label="Puntos Clave"/>}
                            {conversation.type === 'speech' && conversation.aiResults?.tasks && <TabButton id="tasks" label="Tareas"/>}
                            {conversation.type === 'clinical-history' && conversation.aiResults?.clinicalHistory && <TabButton id="clinicalHistory" label="Historia Clínica"/>}
                        </div>
                        
                        {(activeTab === 'clinicalHistory' && conversation.type === 'clinical-history') || activeTab === 'summary' ? (
                            <div 
                                className="prose max-w-none" 
                                dangerouslySetInnerHTML={{ 
                                    __html: activeTab === 'summary' 
                                    ? conversation.aiResults?.summary || '' 
                                    : conversation.aiResults?.clinicalHistory || '' 
                                }}
                            ></div>
                        ) : (
                          <div className="p-6 bg-slate-50/70 rounded-lg min-h-[200px] text-slate-800 leading-relaxed prose max-w-none prose-p:my-2 prose-ul:my-2 prose-li:my-1 prose-headings:text-slate-800">
                              {activeTab === 'transcription' && <p>{conversation.transcription}</p>}
                              
                              {conversation.type === 'speech' && activeTab === 'enhanced' && <div dangerouslySetInnerHTML={{ __html: conversation.aiResults?.enhancedText?.replace(/\n/g, '<br />') || '' }}></div>}
                              {conversation.type === 'speech' && activeTab === 'points' && 
                                  <ul className="list-disc pl-5 space-y-2">
                                      {conversation.aiResults?.keyPoints?.map((point, index) => <li key={index}>{point}</li>)}
                                  </ul>
                              }
                              {conversation.type === 'speech' && activeTab === 'tasks' && (
                                  conversation.aiResults?.tasks && conversation.aiResults.tasks.length > 0 ? (
                                  <ul className="list-disc pl-5 space-y-2">
                                      {conversation.aiResults.tasks.map((task, index) => <li key={index}>{task}</li>)}
                                  </ul>
                                  ) : <p>No se identificaron tareas.</p>
                              )}
                          </div>
                        )}
                    </div>
                </div>
            )}
        </>
      )}

      {isMicSelectorOpen && (
        <MicrophoneSelector
          isOpen={isMicSelectorOpen}
          onClose={() => setIsMicSelectorOpen(false)}
          devices={availableMics}
          onSelect={handleMicSelected}
        />
      )}

      {conversation.transcription && (
        <>
            <button
                onClick={() => setIsChatOpen(true)}
                className="absolute bottom-8 right-8 z-40 p-4 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 transition-all duration-300 transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                aria-label="Abrir chat de IA"
            >
                <BrainCircuitIcon className="w-8 h-8"/>
            </button>

            <ChatModal
                isOpen={isChatOpen}
                onClose={() => setIsChatOpen(false)}
                conversation={conversation}
                onHistoryUpdate={handleChatHistoryUpdate}
            />
        </>
      )}
    </div>
  );
};

export default NoteView;