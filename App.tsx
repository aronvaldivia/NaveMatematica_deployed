
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GameStatus, DifficultySettings, MathProblem } from './types';
import { ASSETS, GAME_CONFIG } from './constants';
import { generateProblem } from './utils/mathGenerator';

// --- Audio Engine ---
let audioCtx: AudioContext | null = null;
let musicInterval: number | null = null;
let musicStep = 0;
let masterMusicGain: GainNode | null = null;
let currentVolumeValue = 0.5;

const initAudio = () => {
  if (audioCtx) return;
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  audioCtx = new AudioContextClass();
  masterMusicGain = audioCtx.createGain();
  masterMusicGain.connect(audioCtx.destination);
  masterMusicGain.gain.setValueAtTime(currentVolumeValue * 0.1, audioCtx.currentTime);
};

const playSound = (type: 'success' | 'error' | 'win') => {
  initAudio();
  if (!audioCtx) return;
  
  const sfxGain = audioCtx.createGain();
  sfxGain.connect(audioCtx.destination);
  sfxGain.gain.setValueAtTime(0.1, audioCtx.currentTime);

  if (type === 'success') {
    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.1);
    const g = audioCtx.createGain();
    g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    osc.connect(g).connect(sfxGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.2);
  } else if (type === 'error') {
    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(146.83, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(73.42, audioCtx.currentTime + 0.3);
    const g = audioCtx.createGain();
    g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    osc.connect(g).connect(sfxGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  } else if (type === 'win') {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = audioCtx!.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, audioCtx!.currentTime + i * 0.15);
      const g = audioCtx!.createGain();
      g.gain.setValueAtTime(0.1, audioCtx!.currentTime + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.01, audioCtx!.currentTime + i * 0.15 + 0.4);
      osc.connect(g).connect(sfxGain);
      osc.start(audioCtx!.currentTime + i * 0.15);
      osc.stop(audioCtx!.currentTime + i * 0.15 + 0.4);
    });
  }
};

const updateMusic = (velocity: number, isPlaying: boolean) => {
  if (!audioCtx || !masterMusicGain) return;
  if (!isPlaying) {
    if (musicInterval) { clearInterval(musicInterval); musicInterval = null; }
    return;
  }
  if (musicInterval) return;

  const melody = [392, 523.25, 659.25, 783.99, 349.23, 440, 523.25, 698.46, 392, 493.88, 587.33, 783.99, 523.25, 523.25, 523.25, 523.25];
  const playStep = () => {
    if (!audioCtx || audioCtx.state === 'suspended' || !masterMusicGain) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const pitchMod = 1 + (velocity * 0.002);
    osc.frequency.setValueAtTime(melody[musicStep % melody.length] * pitchMod, audioCtx.currentTime);
    osc.type = (musicStep % 4 === 0) ? 'square' : 'triangle';
    g.gain.setValueAtTime(0.4, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    osc.connect(g).connect(masterMusicGain);
    osc.start(); osc.stop(audioCtx.currentTime + 0.2);
    musicStep++;
    if (musicInterval) clearInterval(musicInterval);
    const tempo = Math.max(100, 200 - (velocity * 2));
    musicInterval = window.setInterval(playStep, tempo);
  };
  musicInterval = window.setInterval(playStep, 200);
};

const Game: React.FC = () => {
  const [status, setStatus] = useState<GameStatus>(GameStatus.MENU);
  const [score, setScore] = useState(0);
  const [settings, setSettings] = useState<DifficultySettings & { volume: number }>({ 
    digits: 1, timeLimit: 7, volume: 50 
  });
  const [problem, setProblem] = useState<MathProblem | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [distanceProgress, setDistanceProgress] = useState(0); 

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(null);
  const starsRef = useRef<{x: number, y: number, s: number}[]>([]);
  const scrollRef = useRef(0);
  const currentVelocityRef = useRef(GAME_CONFIG.BASE_MIN_SPEED);
  const targetReachedRef = useRef(false);

  const playerImgRef = useRef<HTMLImageElement>(new Image());
  const targetShipImgRef = useRef<HTMLImageElement>(new Image());
  const targetReachedImgRef = useRef<HTMLImageElement>(new Image());

  useEffect(() => {
    playerImgRef.current.src = ASSETS.PLAYER_SHIP;
    targetShipImgRef.current.src = ASSETS.TARGET_SHIP;
    targetReachedImgRef.current.src = ASSETS.TARGET_REACHED;
    const stars = [];
    for(let i=0; i<200; i++) {
        stars.push({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, s: Math.random() * 2 + 0.5 });
    }
    starsRef.current = stars;
    
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    updateMusic(currentVelocityRef.current, status === GameStatus.PLAYING);
    return () => updateMusic(0, false);
  }, [status]);

  useEffect(() => {
    currentVolumeValue = settings.volume / 100;
    if (masterMusicGain && audioCtx) {
      masterMusicGain.gain.setTargetAtTime(currentVolumeValue * 0.1, audioCtx.currentTime, 0.1);
    }
  }, [settings.volume]);

  const startNewGame = useCallback(() => {
    initAudio();
    if (audioCtx?.state === 'suspended') audioCtx.resume();
    setScore(0);
    setDistanceProgress(0);
    targetReachedRef.current = false;
    currentVelocityRef.current = GAME_CONFIG.BASE_MIN_SPEED;
    setProblem(generateProblem(settings.digits));
    setTimeLeft(settings.timeLimit);
    setStatus(GameStatus.PLAYING);
    setShowSettings(false);
  }, [settings]);

  const nextProblem = useCallback(() => {
    setProblem(generateProblem(settings.digits));
    setTimeLeft(settings.timeLimit);
  }, [settings]);

  const handlePenalty = useCallback(() => {
    if (targetReachedRef.current) return;
    playSound('error');
    setScore(prev => {
      const newScore = Math.max(0, prev - 1);
      setDistanceProgress(newScore / GAME_CONFIG.WINS_REQUIRED);
      return newScore;
    });
    currentVelocityRef.current *= 0.4; 
    nextProblem();
  }, [nextProblem]);

  const handleAnswer = (val: number) => {
    if (status !== GameStatus.PLAYING || targetReachedRef.current) return;
    if (val === problem?.answer) {
      playSound('success');
      const newScore = score + 1;
      setScore(newScore);
      const powerBoost = GAME_CONFIG.ACCELERATION * (1 + (newScore / GAME_CONFIG.WINS_REQUIRED));
      currentVelocityRef.current = Math.min(GAME_CONFIG.MAX_BOOST_SPEED, currentVelocityRef.current + powerBoost);
      const newProgress = newScore / GAME_CONFIG.WINS_REQUIRED;
      setDistanceProgress(newProgress);
      if (newScore >= GAME_CONFIG.WINS_REQUIRED) {
        updateMusic(0, false); 
        playSound('win');
        targetReachedRef.current = true;
        setProblem(null);
        setTimeout(() => setStatus(GameStatus.WON), 1200);
      } else {
        nextProblem();
      }
    } else {
      handlePenalty();
    }
  };

  const animate = useCallback(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dynamicBaseSpeed = targetReachedRef.current ? 0 : GAME_CONFIG.BASE_MIN_SPEED + (score * GAME_CONFIG.PROXIMITY_MULTIPLIER);
    if (currentVelocityRef.current > dynamicBaseSpeed) {
        currentVelocityRef.current *= GAME_CONFIG.FRICTION;
    } else {
        currentVelocityRef.current += (dynamicBaseSpeed - currentVelocityRef.current) * 0.1;
    }

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const stretch = currentVelocityRef.current * 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    starsRef.current.forEach(star => {
        star.y = (star.y + currentVelocityRef.current * star.s * 0.2) % canvas.height;
        ctx.beginPath(); ctx.moveTo(star.x, star.y); ctx.lineTo(star.x, star.y + stretch * star.s); ctx.stroke();
    });

    // Detect if we are in mobile layout
    const isMobile = window.innerWidth < 1024;
    const gameAreaWidth = isMobile ? canvas.width : canvas.width * 0.65;
    const gameAreaHeight = isMobile ? canvas.height * 0.6 : canvas.height;
    const centerX = gameAreaWidth / 2;
    
    const shake = (currentVelocityRef.current > 25 && !targetReachedRef.current) ? (Math.random() - 0.5) * (currentVelocityRef.current / 5) : 0;

    const targetY = (gameAreaHeight * 0.2) + shake;
    const targetSize = (isMobile ? 80 : 130) + (Math.sin(Date.now() / 500) * 5);
    const targetImg = targetReachedRef.current ? targetReachedImgRef.current : targetShipImgRef.current;
    
    if (targetReachedRef.current) { ctx.shadowBlur = 30; ctx.shadowColor = '#fbbf24'; }
    ctx.drawImage(targetImg, centerX - targetSize/2 + shake, targetY, targetSize, targetSize);
    ctx.shadowBlur = 0;

    const bottomY = gameAreaHeight - (isMobile ? 80 : 150);
    const playerY = bottomY - (distanceProgress * (bottomY - (targetY + (isMobile ? 40 : 80))));
    const playerSize = isMobile ? 90 : 150;
    
    if (currentVelocityRef.current > 5 && !targetReachedRef.current) {
        ctx.shadowBlur = currentVelocityRef.current;
        ctx.shadowColor = '#3b82f6';
        const engineHeight = (isMobile ? 10 : 20) + currentVelocityRef.current;
        const grad = ctx.createLinearGradient(centerX, playerY + playerSize, centerX, playerY + playerSize + engineHeight);
        grad.addColorStop(0, '#60a5fa'); grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(centerX - 10, playerY + playerSize - 10); ctx.lineTo(centerX + 10, playerY + playerSize - 10); ctx.lineTo(centerX, playerY + playerSize + engineHeight); ctx.fill();
        ctx.shadowBlur = 0;
    }

    ctx.drawImage(playerImgRef.current, centerX - playerSize/2 + shake, playerY + shake, playerSize, playerSize);
    requestRef.current = requestAnimationFrame(animate);
  }, [score, distanceProgress, status]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [animate]);

  useEffect(() => {
    let interval: any;
    if (status === GameStatus.PLAYING && timeLeft > 0 && !targetReachedRef.current) {
      interval = setInterval(() => {
        setTimeLeft(prev => {
            if (prev <= 0.1) { handlePenalty(); return 0; }
            return prev - 0.1;
        });
      }, 100);
    }
    return () => clearInterval(interval);
  }, [status, timeLeft, handlePenalty]);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#020617] text-white flex flex-col lg:flex-row">
      <canvas ref={canvasRef} width={window.innerWidth} height={window.innerHeight} className="absolute top-0 left-0 z-0" />

      {/* Settings Button */}
      <button 
        onClick={() => setShowSettings(true)}
        className="absolute top-4 left-4 z-[60] w-12 h-12 lg:w-14 lg:h-14 bg-slate-900/90 hover:bg-blue-600 rounded-xl lg:rounded-2xl flex items-center justify-center border border-slate-700 shadow-xl transition-all active:scale-90"
      >
        <i className="fa-solid fa-gear text-xl lg:text-2xl text-blue-400"></i>
      </button>

      {/* HUD Info */}
      {status === GameStatus.PLAYING && (
        <div className="absolute top-4 left-20 lg:left-28 flex gap-3 lg:gap-6 z-10">
          <div className="glass-panel px-3 py-1 lg:px-6 lg:py-2 rounded-xl border border-blue-500/30 flex flex-col">
             <span className="hidden lg:block text-[10px] uppercase tracking-widest text-blue-400 font-bold mb-1">Distancia</span>
             <div className="w-24 lg:w-48 h-1.5 lg:h-2 bg-slate-800 rounded-full overflow-hidden mt-1 lg:mt-0">
                <div className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-700 shadow-[0_0_15px_#3b82f6]" style={{ width: `${distanceProgress * 100}%` }} />
             </div>
          </div>
          <div className="glass-panel px-4 py-1 lg:px-6 lg:py-2 rounded-xl border border-red-500/30 flex items-center justify-center">
             <p className={`text-xl lg:text-2xl font-bold orbitron leading-none ${timeLeft < 2 ? 'animate-pulse text-red-500' : 'text-white'}`}>
                {timeLeft.toFixed(1)}s
             </p>
          </div>
        </div>
      )}

      {/* Main Game Layout Container */}
      <div className="relative flex-1 flex flex-col lg:flex-row h-full">
        {/* Empty space for game canvas in flex layout */}
        <div className="flex-1 lg:w-[65%]"></div>

        {/* Exercises Panel */}
        {status === GameStatus.PLAYING && problem && !targetReachedRef.current && (
          <div className="w-full lg:w-[35%] h-[45%] lg:h-full z-20 flex items-end lg:items-center p-4 lg:p-8">
             <div className="glass-panel w-full p-4 lg:p-10 rounded-3xl lg:rounded-[2.5rem] border-t-4 lg:border-t-0 lg:border-l-4 border-blue-500 shadow-2xl flex flex-col gap-4 lg:gap-8">
                <div className="text-center">
                  <p className="text-blue-400 text-[10px] lg:text-xs orbitron uppercase tracking-[0.2em] lg:tracking-[0.3em] mb-1 lg:mb-4">Cálculo de Intercepción</p>
                  <h2 className="text-5xl lg:text-8xl font-black orbitron text-white drop-shadow-[0_0_15px_rgba(59,130,246,0.6)]">
                      {problem.question}
                  </h2>
                </div>
                
                <div className="grid grid-cols-2 lg:flex lg:flex-col gap-3 lg:gap-4 mt-2 lg:mt-6">
                  {problem.options.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() => handleAnswer(opt)}
                      className="group relative py-4 lg:py-6 px-4 lg:px-8 bg-slate-800/40 hover:bg-blue-600 border border-blue-500/20 rounded-xl lg:rounded-2xl text-2xl lg:text-4xl orbitron transition-all active:scale-95 text-center lg:text-left flex justify-center lg:justify-between items-center overflow-hidden"
                    >
                      <span className="relative z-10">{opt}</span>
                      <i className="fa-solid fa-chevron-right text-xl text-blue-400 opacity-0 lg:group-hover:opacity-100 transition-all hidden lg:block"></i>
                    </button>
                  ))}
                </div>

                <div className="hidden lg:grid mt-6 pt-8 border-t border-slate-700/50 grid-cols-2 gap-4 text-center">
                  <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Aciertos</span>
                      <span className="text-xl orbitron text-blue-400">{score}/{GAME_CONFIG.WINS_REQUIRED}</span>
                  </div>
                  <div className="flex flex-col">
                      <span className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Velocidad</span>
                      <span className="text-xl orbitron text-cyan-400">{(currentVelocityRef.current * 10).toFixed(0)}</span>
                  </div>
                </div>
             </div>
          </div>
        )}
      </div>

      {/* Menu / Win Screen Overlay */}
      {(status === GameStatus.MENU || status === GameStatus.WON) && !showSettings && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-6">
          <div className="max-w-md w-full glass-panel p-8 lg:p-12 rounded-[2rem] lg:rounded-[3rem] text-center border-2 border-blue-500/20">
            {status === GameStatus.MENU ? (
              <>
                <div className="w-16 h-16 lg:w-20 lg:h-20 bg-blue-600/20 rounded-2xl lg:rounded-3xl flex items-center justify-center mx-auto mb-6 lg:mb-8 border border-blue-500/50">
                    <i className="fa-solid fa-shuttle-space text-3xl lg:text-4xl text-blue-400"></i>
                </div>
                <h1 className="text-4xl lg:text-5xl font-black orbitron mb-4 text-white">SPACE<br/><span className="text-blue-500">ACCEL</span></h1>
                <p className="text-slate-400 mb-8 lg:mb-10 text-sm lg:text-base">Resuelve rápido para inyectar turbo y alcanzar tu objetivo antes de que escape.</p>
                <button onClick={startNewGame} className="w-full py-4 lg:py-6 bg-blue-600 hover:bg-blue-500 rounded-xl lg:rounded-2xl text-xl lg:text-2xl font-bold orbitron transition-all hover:scale-105">INICIAR MOTOR</button>
              </>
            ) : (
              <>
                <div className="w-20 h-20 lg:w-28 lg:h-28 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-6 lg:mb-8 shadow-[0_0_40px_rgba(34,197,94,0.5)] border-4 border-green-300 overflow-hidden">
                   <img src={ASSETS.TARGET_REACHED} className="w-12 h-12 lg:w-16 lg:h-16 object-contain filter brightness-0 invert" alt="Success" />
                </div>
                <h2 className="text-3xl lg:text-5xl font-black orbitron mb-4 text-green-400">OBJETIVO CAPTURADO</h2>
                <p className="text-slate-300 mb-8 lg:mb-10">Has sincronizado las velocidades con éxito.</p>
                <button onClick={startNewGame} className="w-full py-4 lg:py-5 bg-green-600 hover:bg-green-500 rounded-xl lg:rounded-2xl text-lg lg:text-xl font-bold orbitron">NUEVA MISIÓN</button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Settings Overlay */}
      {showSettings && (
        <div className="absolute inset-0 bg-slate-950/95 flex items-center justify-center z-[100] p-4 lg:p-6 backdrop-blur-xl">
           <div className="max-w-lg w-full glass-panel p-6 lg:p-10 rounded-[2rem] lg:rounded-[3rem] border-2 border-blue-500/30">
              <div className="flex justify-between items-center mb-8 lg:mb-10">
                <h3 className="text-2xl lg:text-3xl orbitron text-blue-400">Configuración</h3>
                <button onClick={() => setShowSettings(false)} className="text-slate-500 hover:text-white p-2"><i className="fa-solid fa-xmark text-2xl"></i></button>
              </div>
              <div className="space-y-6 lg:space-y-8">
                 <div>
                    <div className="flex justify-between items-center mb-4">
                        <label className="block text-[10px] lg:text-xs uppercase tracking-[0.2em] lg:tracking-[0.4em] text-slate-500 font-bold">Volumen Música</label>
                        <span className="text-blue-400 orbitron text-lg lg:text-xl">{settings.volume}%</span>
                    </div>
                    <input type="range" min="0" max="100" step="5" value={settings.volume} onChange={(e) => setSettings(s => ({...s, volume: parseInt(e.target.value)}))} className="w-full h-2 lg:h-3 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                 </div>
                 <div>
                    <label className="block text-[10px] lg:text-xs uppercase tracking-[0.2em] lg:tracking-[0.4em] text-slate-500 mb-4 lg:mb-6 font-bold">Dificultad (Dígitos)</label>
                    <div className="grid grid-cols-3 gap-2 lg:gap-4">
                       {[1, 2, 3].map(d => (
                         <button key={d} onClick={() => setSettings(s => ({...s, digits: d}))} className={`py-3 lg:py-4 rounded-xl lg:rounded-2xl border-2 transition-all orbitron text-xs lg:text-base ${settings.digits === d ? 'bg-blue-600 border-blue-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>{d} {d === 1 ? 'Dígito' : 'Dígitos'}</button>
                       ))}
                    </div>
                 </div>
                 <div>
                    <div className="flex justify-between items-center mb-4 lg:mb-6">
                        <label className="block text-[10px] lg:text-xs uppercase tracking-[0.2em] lg:tracking-[0.4em] text-slate-500 font-bold">Tiempo Límite</label>
                        <span className="text-blue-400 orbitron text-lg lg:text-xl">{settings.timeLimit}s</span>
                    </div>
                    <input type="range" min="5" max="10" step="1" value={settings.timeLimit} onChange={(e) => setSettings(s => ({...s, timeLimit: parseInt(e.target.value)}))} className="w-full h-2 lg:h-3 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                 </div>
              </div>
              <div className="mt-8 lg:mt-10">
                <button onClick={startNewGame} className="w-full py-4 lg:py-5 bg-blue-600 hover:bg-blue-500 rounded-xl lg:rounded-2xl font-bold orbitron text-white shadow-xl transition-transform active:scale-95">GUARDAR Y REINICIAR</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Game;
