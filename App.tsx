
import React, { useState, useEffect, useRef } from 'react';
import { AppState, UserPresence, IntercomConfig, AppTheme } from './types';
import AudioVisualizer from './components/AudioVisualizer';

const BROKER_URL = 'wss://broker.hivemq.com:8000/mqtt';

const THEMES: Record<string, AppTheme[]> = {
  'Héroes': [
    { id: 'ironman', name: 'Iron Man', primary: '#b91c1c', background: '#450a0a', surface: '#7f1d1d', text: '#fbbf24', accent: '#facc15', isDark: true },
    { id: 'spiderman', name: 'Spiderman', primary: '#ef4444', background: '#eff6ff', surface: '#ffffff', text: '#1e3a8a', accent: '#3b82f6', isDark: false },
    { id: 'hulk', name: 'Hulk', primary: '#166534', background: '#2e1065', surface: '#4c1d95', text: '#bef264', accent: '#a3e635', isDark: true },
    { id: 'vision', name: 'Vision', primary: '#0891b2', background: '#fdf2f8', surface: '#ffffff', text: '#be185d', accent: '#f472b6', isDark: false },
    { id: 'panther', name: 'Black Panther', primary: '#111827', background: '#020617', surface: '#1e1b4b', text: '#a78bfa', accent: '#8b5cf6', isDark: true },
    { id: 'lantern', name: 'Green Lantern', primary: '#22c55e', background: '#052e16', surface: '#14532d', text: '#ffffff', accent: '#4ade80', isDark: true },
    { id: 'flash', name: 'The Flash', primary: '#dc2626', background: '#450a0a', surface: '#991b1b', text: '#facc15', accent: '#fbbf24', isDark: true },
  ],
  'Villanos': [
    { id: 'dr-doom', name: 'Dr. Doom', primary: '#6b7280', background: '#064e3b', surface: '#1f2937', text: '#f9fafb', accent: '#10b981', isDark: true },
    { id: 'thanos', name: 'Thanos', primary: '#7e22ce', background: '#1e1b4b', surface: '#4c1d95', text: '#facc15', accent: '#eab308', isDark: true },
    { id: 'joker', name: 'The Joker', primary: '#9333ea', background: '#ffffff', surface: '#f3f4f6', text: '#16a34a', accent: '#9333ea', isDark: false },
  ],
  'Tácticos': [
    { id: 'emerald', name: 'Verde Esmeralda', primary: '#10b981', background: '#f0fdf4', surface: '#ffffff', text: '#064e3b', accent: '#34d399', isDark: false },
    { id: 'deep-forest', name: 'Bosque Profundo', primary: '#15803d', background: '#022c22', surface: '#064e3b', text: '#ecfdf5', accent: '#22c55e', isDark: true },
    { id: 'tactical-olive', name: 'Oliva Táctico', primary: '#65a30d', background: '#1a2e05', surface: '#365314', text: '#f7fee7', accent: '#a3e635', isDark: true },
    { id: 'cyber-green', name: 'Hacker Matrix', primary: '#00ff41', background: '#000000', surface: '#050505', text: '#00ff41', accent: '#ff0000', isDark: true },
  ],
  'Estándar': [
    { id: 'day-light', name: 'Operación Día', primary: '#3b82f6', background: '#ffffff', surface: '#f9fafb', text: '#1e293b', accent: '#60a5fa', isDark: false },
    { id: 'night-oled', name: 'Sigilo Nocturno', primary: '#3b82f6', background: '#000000', surface: '#111827', text: '#f9fafb', accent: '#60a5fa', isDark: true },
    { id: 'nordic', name: 'Nórdico', primary: '#4d7c0f', background: '#fafaf9', surface: '#ffffff', text: '#1c1917', accent: '#a3e635', isDark: false }
  ]
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [presence, setPresence] = useState<Record<string, UserPresence>>({});
  const [logs, setLogs] = useState<{msg: string, type: 'info' | 'voice' | 'text', sender?: string}[]>([]);
  const [textMsg, setTextMsg] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [myCoords, setMyCoords] = useState<{lat: number, lng: number} | null>(null);
  
  const [customTheme, setCustomTheme] = useState<AppTheme>({
    id: 'custom', name: 'Mi Diseño', primary: '#3b82f6', background: '#ffffff', surface: '#f3f4f6', text: '#000000', accent: '#60a5fa', isDark: false
  });
  const [currentTheme, setCurrentTheme] = useState<AppTheme>(THEMES['Tácticos'][0]);
  
  const [config, setConfig] = useState<IntercomConfig>({
    roomName: '',
    username: `OPERADOR-${Math.floor(Math.random() * 999)}`,
    voxEnabled: false
  });

  const clientRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const presenceIntervalRef = useRef<any>(null);
  const myId = useRef(Math.random().toString(36).substring(7));
  const audioQueue = useRef<string[]>([]);
  const isPlaying = useRef(false);
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const html5QrCodeRef = useRef<any>(null);

  useEffect(() => {
    // PWA: Manejo de Instalación
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });

    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    analyserRef.current = audioContextRef.current.createAnalyser();
    
    if ("geolocation" in navigator) {
      navigator.geolocation.watchPosition(
        (pos) => setMyCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        null,
        { enableHighAccuracy: true }
      );
    }

    const savedThemeId = localStorage.getItem('talkie_theme_v1');
    const savedCustom = localStorage.getItem('talkie_custom_theme_v1');
    
    if (savedCustom) {
      const parsed = JSON.parse(savedCustom);
      setCustomTheme(parsed);
      if (savedThemeId === 'custom') setCurrentTheme(parsed);
    }
    
    if (savedThemeId && savedThemeId !== 'custom') {
      const flatThemes = Object.values(THEMES).flat();
      const theme = flatThemes.find(t => t.id === savedThemeId);
      if (theme) setCurrentTheme(theme);
    }

    return () => { 
      cleanupConnection();
      audioContextRef.current?.close(); 
    };
  }, []);

  useEffect(() => {
    if (showQRModal && qrContainerRef.current) {
      qrContainerRef.current.innerHTML = '';
      // @ts-ignore
      new QRCode(qrContainerRef.current, {
        text: config.roomName,
        width: 256,
        height: 256,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: 3
      });
    }
  }, [showQRModal, config.roomName]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('TALKIE-CM: Instalada con éxito');
    }
    setDeferredPrompt(null);
  };

  const cleanupConnection = () => {
    if (clientRef.current) {
      clientRef.current.end();
      clientRef.current = null;
    }
    if (presenceIntervalRef.current) {
      clearInterval(presenceIntervalRef.current);
      presenceIntervalRef.current = null;
    }
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      mediaRecorderRef.current = null;
    }
  };

  const disconnect = () => {
    if (window.confirm("¿Seguro que desea abandonar la sala?")) {
      cleanupConnection();
      setAppState(AppState.IDLE);
      setPresence({});
      setLogs([]);
      addLog("Radio desconectada.");
    }
  };

  const startScanner = async () => {
    setShowScanner(true);
    setTimeout(async () => {
      // @ts-ignore
      const html5QrCode = new Html5Qrcode("scanner-container");
      html5QrCodeRef.current = html5QrCode;
      try {
        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText: string) => {
            setConfig(prev => ({ ...prev, roomName: decodedText.toUpperCase() }));
            stopScanner();
          },
          (errorMessage: string) => {}
        );
      } catch (err) {
        alert("Error de cámara.");
        setShowScanner(false);
      }
    }, 500);
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current) {
      try { await html5QrCodeRef.current.stop(); html5QrCodeRef.current = null; } catch (e) {}
    }
    setShowScanner(false);
  };

  const generateRandomRoom = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 6; i++) { result += chars.charAt(Math.floor(Math.random() * chars.length)); }
    setConfig(prev => ({ ...prev, roomName: result }));
  };

  const changeTheme = (theme: AppTheme) => {
    setCurrentTheme(theme);
    localStorage.setItem('talkie_theme_v1', theme.id);
  };

  const updateCustomTheme = (updates: Partial<AppTheme>) => {
    const newCustom = { ...customTheme, ...updates };
    setCustomTheme(newCustom);
    localStorage.setItem('talkie_custom_theme_v1', JSON.stringify(newCustom));
    if (currentTheme.id === 'custom') setCurrentTheme(newCustom);
  };

  const addLog = (msg: string, type: 'info' | 'voice' | 'text' = 'info', sender?: string) => {
    setLogs(prev => [...prev.slice(-30), { msg, type, sender }]);
  };

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'es-ES';
      utterance.rate = 1.1;
      window.speechSynthesis.speak(utterance);
    }
  };

  const connect = () => {
    if (!config.roomName.trim()) { alert("Indique canal."); return; }
    if (appState !== AppState.IDLE) return;
    setAppState(AppState.CONNECTING);
    addLog(`Sintonizando: ${config.roomName}...`);

    // @ts-ignore
    const client = mqtt.connect(BROKER_URL);
    clientRef.current = client;

    client.on('connect', () => {
      const baseTopic = `talkie-cm/radio/v1/${config.roomName}`;
      client.subscribe(baseTopic);
      client.subscribe(`${baseTopic}/presence`);
      client.subscribe(`${baseTopic}/text`);
      setAppState(AppState.CONNECTED);
      addLog("Canal Activo.");
      
      presenceIntervalRef.current = setInterval(() => {
        if (clientRef.current?.connected) {
          clientRef.current.publish(`${baseTopic}/presence`, JSON.stringify({
            id: myId.current,
            name: config.username,
            ts: Date.now(),
            coords: myCoords
          }));
        }
      }, 5000);
    });

    client.on('message', (topic: string, message: Buffer) => {
      const data = JSON.parse(message.toString());
      const baseTopic = `talkie-cm/radio/v1/${config.roomName}`;
      if (topic === baseTopic) { if (data.sender !== myId.current) queueAudio(data.blob); } 
      else if (topic.endsWith('/text')) {
        if (data.sender !== myId.current) {
          addLog(`${data.senderName}: ${data.text}`, 'text', data.senderName);
          speakText(`${data.senderName} dice: ${data.text}`);
        }
      } else if (topic.endsWith('/presence')) {
        setPresence(prev => ({ ...prev, [data.id]: { user_id: data.id, username: data.name, is_transmitting: false, last_seen: new Date().toISOString(), coords: data.coords } }));
      }
    });

    client.on('error', () => { addLog("Error Radio."); setAppState(AppState.IDLE); });
  };

  const queueAudio = (base64: string) => { audioQueue.current.push(base64); if (!isPlaying.current) playNext(); };

  const playNext = async () => {
    if (audioQueue.current.length === 0) { isPlaying.current = false; if (appState === AppState.RECEIVING) setAppState(AppState.CONNECTED); return; }
    isPlaying.current = true;
    setAppState(AppState.RECEIVING);
    const base64 = audioQueue.current.shift();
    try {
      const resp = await fetch(`data:audio/webm;base64,${base64}`);
      const arrayBuffer = await (await resp.blob()).arrayBuffer();
      const audioBuffer = await audioContextRef.current!.decodeAudioData(arrayBuffer);
      const source = audioContextRef.current!.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current!.destination);
      source.onended = playNext;
      source.start();
    } catch (e) { playNext(); }
  };

  const sendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!textMsg.trim() || !clientRef.current) return;
    clientRef.current.publish(`talkie-cm/radio/v1/${config.roomName}/text`, JSON.stringify({ sender: myId.current, senderName: config.username, text: textMsg }));
    addLog(`Yo: ${textMsg}`, 'text', 'Tú');
    setTextMsg('');
  };

  const startTalking = async () => {
    if (appState !== AppState.CONNECTED) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = audioContextRef.current!.createMediaStreamSource(stream);
      source.connect(analyserRef.current!);
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0 && clientRef.current) {
          const reader = new FileReader();
          reader.readAsDataURL(e.data);
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(',')[1];
            clientRef.current.publish(`talkie-cm/radio/v1/${config.roomName}`, JSON.stringify({ sender: myId.current, blob: base64 }));
          };
        }
      };
      recorder.start(300);
      setAppState(AppState.TRANSMITTING);
    } catch (err) { addLog("Error Mic."); }
  };

  const stopTalking = () => { if (mediaRecorderRef.current) { mediaRecorderRef.current.stop(); mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop()); mediaRecorderRef.current = null; } setAppState(AppState.CONNECTED); };

  const calculateRelativePos = (userLat: number, userLng: number) => {
    if (!myCoords) return null;
    const R = 6371e3; 
    const φ1 = myCoords.lat * Math.PI/180;
    const φ2 = userLat * Math.PI/180;
    const Δφ = (userLat-myCoords.lat) * Math.PI/180;
    const Δλ = (userLng-myCoords.lng) * Math.PI/180;
    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1)*Math.sin(φ2) - Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δλ);
    const bearing = Math.atan2(y, x) * 180/Math.PI;
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return { distance: R * c, bearing };
  };

  return (
    <div className="flex flex-col h-screen w-full transition-all duration-700 ease-in-out overflow-hidden" style={{ backgroundColor: currentTheme.background, color: currentTheme.text }}>
      
      {/* Modales QR / Scanner */}
      {showQRModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md bg-black/60">
          <div className="bg-white rounded-[3rem] p-8 shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full animate-in zoom-in duration-300">
             <h3 className="text-black font-black uppercase tracking-widest text-center">Código de Canal:<br/>{config.roomName}</h3>
             <div ref={qrContainerRef} className="bg-white p-4 rounded-3xl border border-black/10"></div>
             <p className="text-[10px] text-black font-bold uppercase opacity-40 text-center">Apunta la cámara de otro dispositivo para sincronizar</p>
             <button onClick={() => setShowQRModal(false)} className="w-full py-4 rounded-2xl bg-black text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-all">Cerrar</button>
          </div>
        </div>
      )}

      {showScanner && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 backdrop-blur-2xl bg-black">
          <div className="relative w-full max-w-sm aspect-square border-4 border-white/20 rounded-[2rem] overflow-hidden" id="scanner-container">
             <div className="scanner-laser"></div>
          </div>
          <div className="mt-8 flex flex-col items-center gap-4">
            <h3 className="text-white font-black uppercase tracking-[0.3em]">Buscando Canal...</h3>
            <button onClick={stopScanner} className="px-10 py-4 rounded-2xl bg-red-600 text-white font-black uppercase tracking-widest text-xs active:scale-95 transition-all">Abortar</button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 shadow-xl flex justify-between items-center z-20 relative" style={{ backgroundColor: currentTheme.primary, color: '#fff' }}>
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-2.5 rounded-2xl border border-white/20">
             <i className="fa-solid fa-satellite-dish text-xl animate-pulse"></i>
          </div>
          <div>
            <h1 className="text-lg font-black uppercase tracking-tight leading-none">TALKIE-CM</h1>
            <p className="text-[9px] font-bold opacity-80 uppercase tracking-widest mt-1">
              {appState === AppState.IDLE ? 'Radio Standby' : `Grid: ${config.roomName}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {appState !== AppState.IDLE && (
            <button onClick={disconnect} className="w-10 h-10 flex items-center justify-center bg-red-600/20 hover:bg-red-600 rounded-xl transition-all" title="Salir de la Sala">
              <i className="fa-solid fa-power-off text-lg"></i>
            </button>
          )}
          <button onClick={() => setShowSettings(!showSettings)} className="w-10 h-10 flex items-center justify-center hover:bg-white/20 rounded-xl transition-all">
            <i className={`fa-solid ${showSettings ? 'fa-xmark' : 'fa-sliders'} text-lg`}></i>
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        
        {/* Settings / Theme Drawer */}
        <div className={`absolute inset-0 z-30 p-6 flex flex-col space-y-6 overflow-y-auto backdrop-blur-2xl transition-all duration-500 ${showSettings ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'}`}
          style={{ backgroundColor: currentTheme.isDark ? 'rgba(0, 0, 0, 0.98)' : 'rgba(255, 255, 255, 0.98)' }}>
          
          <div className="flex justify-between items-center border-b pb-4" style={{ borderColor: `${currentTheme.primary}20` }}>
             <h2 className="text-2xl font-black uppercase tracking-tighter" style={{ color: currentTheme.primary }}>Configuración</h2>
             <button onClick={() => setShowSettings(false)} className="text-xl opacity-40 hover:opacity-100 transition-opacity"><i className="fa-solid fa-circle-xmark"></i></button>
          </div>

          <div className="space-y-8">
            {/* PWA Install Button */}
            {deferredPrompt && (
              <button onClick={handleInstallClick} className="w-full p-6 rounded-[2rem] bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-xl flex items-center justify-between group hover:scale-[1.02] active:scale-95 transition-all">
                <div className="flex flex-col items-start">
                   <span className="text-xs font-black uppercase tracking-widest">Instalación Táctica</span>
                   <span className="text-[9px] opacity-70 font-bold uppercase">Añadir a pantalla de inicio</span>
                </div>
                <i className="fa-solid fa-download text-xl group-hover:bounce"></i>
              </button>
            )}

            {/* Temas */}
            {Object.entries(THEMES).map(([category, items]) => (
              <div key={category} className="space-y-3">
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40 ml-2">{category}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {items.map(t => (
                    <button key={t.id} onClick={() => changeTheme(t)} 
                      className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all hover:scale-105 ${currentTheme.id === t.id ? 'shadow-xl' : 'opacity-70 grayscale-[0.5] hover:grayscale-0'}`}
                      style={{ backgroundColor: t.surface, borderColor: currentTheme.id === t.id ? t.primary : 'transparent', color: t.text }}>
                      <div className="w-8 h-8 rounded-full shadow-inner border border-black/5" style={{ backgroundColor: t.primary }}></div>
                      <span className="text-[8px] font-black uppercase text-center leading-none">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Diseño */}
            <div className="p-6 rounded-[2.5rem] border-2 space-y-4" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}20` }}>
              <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: currentTheme.primary }}>Laboratorio de Diseño</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[{ label: 'Identidad', k: 'primary' }, { label: 'Fondo', k: 'background' }, { label: 'Paneles', k: 'surface' }, { label: 'Texto', k: 'text' }, { label: 'Acento', k: 'accent' }].map(f => (
                  <div key={f.k} className="flex flex-col gap-1.5">
                    <label className="text-[9px] font-black uppercase opacity-40">{f.label}</label>
                    <input type="color" value={(customTheme as any)[f.k]} onChange={e => updateCustomTheme({ [f.k]: e.target.value })} className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-none overflow-hidden" />
                  </div>
                ))}
                <div className="flex flex-col gap-1.5 justify-center">
                   <button onClick={() => updateCustomTheme({ isDark: !customTheme.isDark })} className="px-3 py-2 rounded-xl text-[9px] font-black uppercase border" style={{ backgroundColor: customTheme.isDark ? '#000' : '#fff', color: customTheme.isDark ? '#fff' : '#000' }}>
                     {customTheme.isDark ? 'Dark' : 'Light'}
                   </button>
                </div>
              </div>
              <button onClick={() => changeTheme(customTheme)} className="w-full py-3 rounded-xl bg-black/10 text-[9px] font-black uppercase tracking-widest hover:bg-black/20 transition-all">Activar Mi Diseño</button>
            </div>

            {/* Créditos */}
            <div className="p-6 rounded-[2.5rem] border-2 space-y-4" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}20` }}>
              <div className="flex items-center justify-between">
                <div><p className="text-[10px] font-black uppercase opacity-40">Autor</p><p className="text-sm font-black tracking-tighter">Mc Wolf</p></div>
                <div className="flex gap-3">
                  <a href="https://www.facebook.com/share/1aJC2QMujs/" target="_blank" className="w-10 h-10 flex items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg"><i className="fa-brands fa-facebook-f"></i></a>
                  <a href="https://www.instagram.com/mc_roony03?igsh=MW41bmh6ZmpyZXI4bg==" target="_blank" className="w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600 text-white shadow-lg"><i className="fa-brands fa-instagram"></i></a>
                </div>
              </div>
            </div>
          </div>
          <button onClick={() => setShowSettings(false)} className="w-full py-5 rounded-[2rem] font-black text-white shadow-2xl uppercase text-xs sticky bottom-0 active:scale-95 transition-all" style={{ backgroundColor: currentTheme.primary }}>Cerrar</button>
        </div>

        {/* Interface */}
        <div className="flex-1 flex flex-col p-4 space-y-4 overflow-hidden max-w-6xl mx-auto w-full">
          <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden">
            <div className="flex-1 rounded-[3rem] shadow-2xl p-6 flex flex-col relative overflow-hidden transition-all border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
              <div className="flex-1 overflow-y-auto space-y-4 scroll-hide pb-20">
                 {logs.length === 0 && (
                   <div className="h-full flex flex-col items-center justify-center opacity-10">
                      <i className="fa-solid fa-signal-stream text-7xl mb-4 animate-pulse"></i>
                      <p className="font-black uppercase tracking-[0.4em] text-xs">Standby Radio</p>
                   </div>
                 )}
                 {logs.map((log, i) => (
                   <div key={i} className={`flex ${log.sender === 'Tú' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-4 rounded-[2rem] shadow-sm text-sm ${log.type === 'text' ? 'font-medium' : 'text-[10px] font-bold opacity-50'}`} style={{ backgroundColor: log.type === 'text' ? (log.sender === 'Tú' ? currentTheme.primary : (currentTheme.isDark ? '#1f2937' : '#f3f4f6')) : 'transparent', color: log.type === 'text' ? (log.sender === 'Tú' ? '#fff' : currentTheme.text) : currentTheme.text, borderBottomRightRadius: log.sender === 'Tú' ? '4px' : '2rem', borderBottomLeftRadius: log.sender === 'Tú' ? '2rem' : '4px' }}>
                        {log.type === 'text' && <p className="text-[8px] font-black uppercase mb-1 opacity-50">{log.sender}</p>}
                        {log.msg}
                      </div>
                   </div>
                 ))}
              </div>
              <div className="absolute bottom-6 left-6 right-6 h-16 flex items-center justify-center pointer-events-none">
                <AudioVisualizer analyser={analyserRef.current} active={appState === AppState.TRANSMITTING || appState === AppState.RECEIVING} color={appState === AppState.TRANSMITTING ? currentTheme.accent : currentTheme.primary} />
              </div>
            </div>

            <div className="w-full lg:w-80 rounded-[3rem] shadow-2xl p-6 flex flex-col items-center justify-center relative overflow-hidden border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
                <h3 className="text-[10px] font-black opacity-30 uppercase tracking-[0.4em] absolute top-6">Scanner Grid</h3>
                <div className="relative w-56 h-56 rounded-full border-2 overflow-hidden bg-black/5" style={{ borderColor: `${currentTheme.primary}20` }}>
                  <div className="radar-sweep" style={{ background: `conic-gradient(from 0deg, transparent, ${currentTheme.primary}30)` }}></div>
                  {Object.values(presence).map(u => {
                    if (!u.coords || !myCoords) return null;
                    const r = calculateRelativePos(u.coords.lat, u.coords.lng);
                    if (!r) return null;
                    const d = Math.min(r.distance / 2000, 1) * 110;
                    const a = (r.bearing - 90) * Math.PI / 180;
                    return (
                      <div key={u.user_id} className="absolute w-4 h-4 -ml-2 -mt-2 group z-10" style={{ left: 112 + d * Math.cos(a), top: 112 + d * Math.sin(a) }}>
                        <div className="w-full h-full rounded-full animate-ping absolute" style={{ backgroundColor: currentTheme.primary }}></div>
                        <div className="w-full h-full rounded-full relative shadow-lg" style={{ backgroundColor: currentTheme.primary }}></div>
                        <div className="absolute top-5 left-1/2 -translate-x-1/2 bg-black/80 text-white text-[8px] font-black px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 whitespace-nowrap">{u.username} ({Math.round(r.distance)}m)</div>
                      </div>
                    );
                  })}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-blue-500 shadow-xl border-2 border-white z-20"></div>
                </div>
            </div>
          </div>

          <div className="space-y-4">
             {appState === AppState.IDLE ? (
               <div className="rounded-[3rem] p-8 shadow-2xl space-y-6 border" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}10` }}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black opacity-30 uppercase ml-4">Canal Táctico</label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input type="text" value={config.roomName} placeholder="Nombre o Generar..." onChange={e => setConfig({...config, roomName: e.target.value.toUpperCase()})} className="w-full rounded-2xl p-4 pr-12 text-sm outline-none font-black border-2 transition-all" style={{ backgroundColor: currentTheme.background, borderColor: config.roomName ? `${currentTheme.primary}40` : `${currentTheme.primary}10`, color: currentTheme.text }} />
                          <button onClick={generateRandomRoom} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center hover:bg-black/5 rounded-lg transition-all"><i className="fa-solid fa-dice-d20" style={{ color: currentTheme.primary }}></i></button>
                        </div>
                        <button onClick={startScanner} className="w-14 h-14 flex items-center justify-center rounded-2xl border-2 hover:bg-black/5 transition-all" style={{ borderColor: `${currentTheme.primary}20` }}><i className="fa-solid fa-qrcode" style={{ color: currentTheme.primary }}></i></button>
                        {config.roomName && <button onClick={() => setShowQRModal(true)} className="w-14 h-14 flex items-center justify-center rounded-2xl border-2 hover:bg-black/5 transition-all" style={{ borderColor: `${currentTheme.primary}20` }}><i className="fa-solid fa-share-nodes" style={{ color: currentTheme.primary }}></i></button>}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black opacity-30 uppercase ml-4">Operador</label>
                      <input type="text" value={config.username} onChange={e => setConfig({...config, username: e.target.value.toUpperCase()})} className="w-full rounded-2xl p-4 text-sm outline-none font-black border-2" style={{ backgroundColor: currentTheme.background, borderColor: `${currentTheme.primary}10`, color: currentTheme.text }} />
                    </div>
                  </div>
                  <button onClick={connect} disabled={!config.roomName.trim()} className={`w-full py-5 text-white rounded-2xl font-black shadow-xl hover:brightness-110 active:scale-[0.98] transition-all uppercase text-xs ${!config.roomName.trim() ? 'opacity-50 cursor-not-allowed' : ''}`} style={{ backgroundColor: currentTheme.primary }}>Inicializar Radio</button>
               </div>
             ) : (
               <div className="flex flex-col gap-4">
                 <form onSubmit={sendText} className="flex gap-3 px-2">
                    <input type="text" value={textMsg} onChange={e => setTextMsg(e.target.value)} placeholder="Dictar mensaje..." className="flex-1 rounded-2xl px-6 py-4 text-sm shadow-xl outline-none border-2 transition-all" style={{ backgroundColor: currentTheme.surface, color: currentTheme.text, borderColor: `${currentTheme.primary}10` }} />
                    <button type="submit" className="text-white w-14 h-14 flex items-center justify-center rounded-2xl shadow-xl active:scale-90 transition-all" style={{ backgroundColor: currentTheme.primary }}><i className="fa-solid fa-paper-plane"></i></button>
                 </form>
                 <div className="flex justify-center items-center py-4 relative">
                   <button onMouseDown={startTalking} onMouseUp={stopTalking} onTouchStart={startTalking} onTouchEnd={stopTalking} className={`ptt-button w-40 h-40 rounded-full shadow-2xl flex flex-col items-center justify-center border-[10px] transition-all relative overflow-hidden ${appState === AppState.TRANSMITTING ? 'transmitting' : ''}`} style={{ backgroundColor: appState === AppState.TRANSMITTING ? currentTheme.accent : currentTheme.surface, borderColor: appState === AppState.TRANSMITTING ? '#fff' : `${currentTheme.primary}10`, color: appState === AppState.TRANSMITTING ? '#000' : currentTheme.primary }}>
                     {appState === AppState.TRANSMITTING && (<><div className="radio-wave radio-wave-1 inset-0" style={{ borderColor: '#000' }}></div><div className="radio-wave radio-wave-2 inset-0" style={{ borderColor: '#000' }}></div><div className="radio-wave radio-wave-3 inset-0" style={{ borderColor: '#000' }}></div></>)}
                     <i className={`fa-solid ${appState === AppState.TRANSMITTING ? 'fa-microphone-lines' : 'fa-microphone'} text-5xl mb-2 z-10 relative`}></i>
                     <span className="text-[10px] font-black uppercase tracking-widest z-10 relative">{appState === AppState.TRANSMITTING ? 'Transmitiendo' : 'PTT Radio'}</span>
                   </button>
                 </div>
               </div>
             )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="hidden xl:flex w-80 border-l p-8 flex-col space-y-8 transition-all" style={{ backgroundColor: currentTheme.surface, borderColor: `${currentTheme.primary}08` }}>
          <div className="flex-1 overflow-hidden flex flex-col">
            <h3 className="text-[10px] font-black opacity-30 uppercase tracking-[0.4em] mb-6">Operadores</h3>
            <div className="space-y-3 overflow-y-auto scroll-hide">
               {Object.values(presence).map(u => (
                 <div key={u.user_id} className="flex items-center gap-4 p-4 rounded-2xl bg-black/5 hover:bg-black/10 transition-all">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-xs shadow-md" style={{ backgroundColor: currentTheme.primary }}>{u.username.substring(0, 1)}</div>
                    <div className="flex-1 min-w-0"><p className="text-xs font-black truncate uppercase tracking-tighter">{u.username}</p><p className="text-[8px] font-bold opacity-40 uppercase">Operativo</p></div>
                 </div>
               ))}
            </div>
          </div>
          <div className="p-6 rounded-2xl shadow-inner flex flex-col gap-3 border" style={{ backgroundColor: currentTheme.background, borderColor: `${currentTheme.primary}05` }}>
             <p className="text-[9px] font-black uppercase tracking-widest opacity-30">Status</p>
             <div className="flex justify-between items-center text-[10px] font-bold"><span>Versión</span><span className="text-blue-600">CM-V1.1 PWA</span></div>
             <div className="flex justify-between items-center text-[10px] font-bold"><span>Radar</span><span className={myCoords ? 'text-green-600' : 'text-red-500'}>{myCoords ? 'Grid Sync' : 'Lost Signal'}</span></div>
             {appState !== AppState.IDLE && (<button onClick={disconnect} className="mt-4 w-full py-2 bg-red-600 text-white rounded-xl font-black uppercase text-[9px] tracking-widest hover:brightness-110 active:scale-95 transition-all">Abortar</button>)}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
