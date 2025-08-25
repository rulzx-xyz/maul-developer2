import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Notification } from './types';
import { ERROR_MESSAGES } from './constants';

// This function is intentionally inefficient to simulate CPU load and cause lag.
const performHeavyCalculation = () => {
    let result = 0;
    for (let i = 0; i < 250000; i++) {
        result += Math.sqrt(i) * Math.sin(i);
    }
    return result;
};

const App: React.FC = () => {
    const [pin, setPin] = useState<string>('');
    const [errorCount, setErrorCount] = useState<number>(0);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const [isInputDisabled, setIsInputDisabled] = useState<boolean>(false);
    const [showBlood, setShowBlood] = useState<boolean>(false);
    const [countdown, setCountdown] = useState<number | null>(null);
    const [showSkull, setShowSkull] = useState<boolean>(false);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [systemError, setSystemError] = useState<string | null>(null);
    const [isSpammingErrors, setIsSpammingErrors] = useState<boolean>(false);
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
    const pinInputRef = useRef<HTMLInputElement>(null);
    const audioRef = useRef<HTMLAudioElement>(null);
    
    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const playSound = useCallback((type: 'error' | 'alarm') => {
        try {
            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            if (type === 'error') {
                oscillator.type = 'sawtooth';
                oscillator.frequency.setValueAtTime(150, audioContext.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.5, audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
            } else { // alarm
                oscillator.type = 'square';
                oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
                oscillator.frequency.setValueAtTime(300, audioContext.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.7, audioContext.currentTime);
                gainNode.gain.setValueAtTime(0.7, audioContext.currentTime + 0.1);
                gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
            }
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            oscillator.start();
            oscillator.stop(audioContext.currentTime + 0.3);
        } catch (e) {
            console.warn("Audio context not supported.");
        }
    }, []);

    const addNotification = useCallback(() => {
        const newNotification: Notification = {
            id: Date.now() + Math.random(),
            text: ERROR_MESSAGES[Math.floor(Math.random() * ERROR_MESSAGES.length)],
            x: Math.random() * 85,
            y: -50,
            speed: Math.random() * 2 + 0.5, // Slower for lag effect
            fontSize: Math.floor(Math.random() * 8) + 14,
            color: `rgb(255, ${Math.floor(Math.random() * 80)}, ${Math.floor(Math.random() * 80)})`,
            rotation: Math.random() * 20 - 10,
        };
        setNotifications(prev => [...prev, newNotification]);
    }, []);

    // Effect for falling notifications and lag simulation
    useEffect(() => {
        const animationFrameId = requestAnimationFrame(function update() {
            setNotifications(prev => 
                prev.map(n => ({ ...n, y: n.y + n.speed }))
                    .filter(n => n.y < window.innerHeight)
            );
            
            if (isMobile) {
                // Induce extreme lag on mobile devices
                performHeavyCalculation(); // Heavy CPU load
                // Flood the DOM
                for (let i = 0; i < 2; i++) {
                    addNotification();
                }
            } else {
                // Normal behavior on desktop
                if (Math.random() < 0.15) {
                    addNotification();
                }
            }

            requestAnimationFrame(update);
        });
        
        for (let i = 0; i < 8; i++) {
            setTimeout(() => addNotification(), i * 500);
        }

        return () => cancelAnimationFrame(animationFrameId);
    }, [addNotification, isMobile]);
    
    // Effect for intermittent system error notification
    useEffect(() => {
        if (countdown !== null || isSpammingErrors) {
            setSystemError(null);
            return;
        }

        let errorTimer: ReturnType<typeof setTimeout>;

        const triggerError = () => {
            const randomMessage = ERROR_MESSAGES[Math.floor(Math.random() * ERROR_MESSAGES.length)];
            setSystemError(randomMessage);

            setTimeout(() => {
                setSystemError(null);
            }, Math.random() * 2000 + 3000);
        };

        const scheduleNextError = () => {
            errorTimer = setTimeout(() => {
                triggerError();
                scheduleNextError();
            }, Math.random() * 10000 + 5000);
        };

        scheduleNextError();

        return () => clearTimeout(errorTimer);
    }, [countdown, isSpammingErrors]);

    // Effect for spamming system errors when skull appears
    useEffect(() => {
        if (!isSpammingErrors) return;

        const spamInterval = setInterval(() => {
            const randomMessage = ERROR_MESSAGES[Math.floor(Math.random() * ERROR_MESSAGES.length)];
            setSystemError(randomMessage);
        }, 150);

        return () => {
            clearInterval(spamInterval);
            setSystemError(null);
        };
    }, [isSpammingErrors]);

    // Effect for countdown logic
    useEffect(() => {
        if (countdown === null || countdown < 0) return;

        if (countdown === 0) {
            setShowSkull(true);
            playSound('alarm');
            setIsSpammingErrors(true);

            setTimeout(() => {
                setShowSkull(false);
                setIsSpammingErrors(false);
                setShowBlood(false);
                setIsInputDisabled(false);
                setErrorCount(0);
                setErrorMessage('');
                setPin('');
                setCountdown(null);
                pinInputRef.current?.focus();
            }, 3000);
            return;
        }

        const timerId = setTimeout(() => {
            setCountdown(countdown - 1);
            playSound('alarm');
        }, 1000);

        return () => clearTimeout(timerId);
    }, [countdown, playSound]);

    // Handles automatic music playback
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.volume = 0.4;
        let canPlayAudio = false;

        const startAudioOnInteraction = () => {
            audio.play().catch(() => {});
            canPlayAudio = true;
            cleanupInteractionListeners();
        };

        const cleanupInteractionListeners = () => {
            document.removeEventListener('click', startAudioOnInteraction);
            document.removeEventListener('keydown', startAudioOnInteraction);
            document.removeEventListener('touchstart', startAudioOnInteraction);
        };

        const playPromise = audio.play();

        playPromise.then(() => {
            canPlayAudio = true;
        }).catch(error => {
            console.warn("Autoplay was blocked by the browser. A user interaction is required.");
            document.addEventListener('click', startAudioOnInteraction);
            document.addEventListener('keydown', startAudioOnInteraction);
            document.addEventListener('touchstart', startAudioOnInteraction);
        });
        
        const handleVisibilityChange = () => {
            if (canPlayAudio && !document.hidden && audio.paused) {
                 audio.play().catch(() => {});
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            cleanupInteractionListeners();
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    const handlePinSubmit = useCallback(() => {
        playSound('error');
        const newErrorCount = errorCount + 1;
        setErrorCount(newErrorCount);

        if (newErrorCount >= 5) {
            setShowBlood(true);
            setErrorMessage("FINAL WARNING: SYSTEM WIPE INITIATING...");
            setIsInputDisabled(true);
            setPin('');
            setCountdown(5);
        } else {
            setErrorMessage(`⛔ ACCESS DENIED! ATTEMPTS: ${newErrorCount}/5 ⛔`);
            setPin('');
            for (let i = 0; i < 4; i++) {
                addNotification();
            }
            pinInputRef.current?.focus();
        }
    }, [errorCount, addNotification, playSound]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handlePinSubmit();
        }
    };
    
    return (
        <div className="relative flex items-center justify-center h-screen bg-black text-green-500 overflow-hidden">
            <audio ref={audioRef} src="https://files.catbox.moe/pecqc8.mp3" loop preload="auto" autoPlay />
            <div className="scanline-animation absolute top-0 left-0 w-full h-3 bg-gradient-to-b from-transparent via-green-900/60 to-transparent shadow-[0_0_15px_rgba(0,255,0,0.8)] z-50 pointer-events-none"></div>
            <div className="noise-bg fixed top-0 left-0 w-full h-full opacity-[0.05] z-0 pointer-events-none"></div>
            <div className="glitch-effect-animation absolute top-0 left-0 w-full h-full bg-gradient-to-t from-green-500/5 to-red-500/5 opacity-10 z-10 pointer-events-none"></div>
            <div className={`blood-effect fixed top-0 left-0 w-full h-full pointer-events-none z-30 transition-opacity duration-[2000ms] ${showBlood ? 'opacity-70' : 'opacity-0'}`}></div>

            {systemError && (
                 <div className="flicker-animation fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11/12 max-w-4xl bg-black/90 border-4 border-red-700 text-red-300 p-6 sm:p-10 z-[60] text-center shadow-2xl shadow-red-500/60 backdrop-blur-md">
                    <h2 className="font-bold uppercase tracking-widest text-xl sm:text-3xl mb-4 text-red-500 [text-shadow:0_0_8px_#ff0000]">[ KERNEL PANIC - FATAL EXCEPTION ]</h2>
                    <p className="text-lg sm:text-2xl mt-2 break-words">{systemError}</p>
                    <p className="text-sm sm:text-base mt-6 text-yellow-400">!! SYSTEM HALTED !!</p>
                </div>
            )}

            {countdown !== null && countdown > 0 && (
                <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-8xl md:text-9xl font-bold text-red-600 [text-shadow:0_0_20px_rgba(255,0,0,0.9)] z-50 transition-opacity duration-500">
                    {countdown}
                </div>
            )}
            {showSkull && (
                <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[120px] md:text-[150px] text-red-600 [text-shadow:0_0_20px_rgba(255,0,0,0.9)] z-50">
                    💀
                </div>
            )}
            
            {notifications.map(note => (
                <div
                    key={note.id}
                    className="notification absolute font-bold [text-shadow:0_0_5px_rgba(255,0,0,0.8)] whitespace-nowrap z-0 pointer-events-none"
                    style={{
                        left: `${note.x}vw`,
                        top: `${note.y}px`,
                        fontSize: `${note.fontSize}px`,
                        color: note.color,
                        transform: `rotate(${note.rotation}deg)`,
                        ...(isMobile && { // Expensive styles ONLY for mobile
                            backdropFilter: 'blur(1px)',
                            filter: 'drop-shadow(0 0 4px rgba(255, 0, 0, 0.5))',
                        })
                    }}
                >
                    {note.text}
                </div>
            ))}

            <div className="container-border-animate relative text-center p-4 sm:p-8 md:p-12 border-4 border-red-600 bg-black/85 backdrop-blur-sm shadow-[0_0_25px_rgba(255,0,0,0.7),inset_0_0_20px_rgba(0,255,0,0.2)] max-w-5xl w-11/12 z-20 overflow-hidden">
                <h1 className="header-animate text-red-500 text-3xl sm:text-5xl font-bold mb-6 sm:mb-8 [text-shadow:0_0_5px_#000,0_0_15px_#ff2d2d,0_0_25px_#ff2d2d] tracking-widest relative uppercase">
                    <span className="text-2xl sm:text-4xl align-middle" aria-hidden="true">☠️</span> Ransomware Maulana <span className="text-2xl sm:text-4xl align-middle" aria-hidden="true">☠️</span>
                </h1>

                <div className="terminal-text-animation text-base sm:text-xl mx-auto max-w-full inline-block my-4">
                    &gt; SYSTEM ANDA TELAH TERKUNCI...
                </div>
                
                <div className="my-6 sm:my-8 text-left max-w-3xl mx-auto border-t border-b border-green-800 py-4 space-y-2">
                    <p className="text-cyan-400 text-sm sm:text-base">// STATUS SISTEM: <span className="text-red-500 font-bold">LOCKED</span></p>
                    <p className="text-base sm:text-lg">
                        Sistem Anda sekarang dikunci oleh <span className="text-red-500 font-bold">RANSOMWARE-TROJAN-MALWARE</span>.
                    </p>
                    <p className="text-xs sm:text-sm text-gray-400">
                        Semua pertahanan telah dilewati. Berhati-hatilah dengan tautan dan file yang mencurigakan di masa mendatang.
                    </p>
                    <p className="text-[10px] sm:text-xs text-yellow-500 mt-4 text-right">- DEVELOPER: MAULANA -</p>
                </div>

                <div className="my-6 sm:my-8">
                     <p className="text-cyan-400 mb-3 text-sm sm:text-base">// SYSTEM RECOVERY</p>
                     <p className="my-5 text-lg sm:text-xl [text-shadow:0_0_5px_rgba(0,255,0,0.7)]">
                        <span className="spin-animation inline-block text-2xl sm:text-3xl mx-2">⚠</span>
                        ‼ MASUKKAN PIN UNTUK MEMULIHKAN AKSES SISTEM ‼
                        <span className="spin-animation inline-block text-2xl sm:text-3xl mx-2">⚠</span>
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row justify-center items-center my-6" role="group" aria-label="PIN Submission">
                    <input
                        ref={pinInputRef}
                        type="password"
                        className="bg-black border-2 border-red-500 text-green-400 text-3xl p-3 w-full sm:w-64 text-center tracking-[10px] outline-none shadow-[0_0_10px_rgba(255,0,0,0.5)] transition-all duration-300 focus:shadow-[0_0_15px_rgba(255,0,0,0.8)] focus:border-yellow-400 disabled:opacity-50"
                        maxLength={6}
                        autoFocus
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isInputDisabled}
                        aria-label="Decryption PIN Input"
                        placeholder="------"
                    />
                    <button
                        onClick={handlePinSubmit}
                        disabled={isInputDisabled}
                        className="mt-4 sm:mt-0 sm:ml-4 w-full sm:w-auto bg-black border-2 border-red-500 text-green-400 font-bold py-3 px-6 uppercase tracking-widest text-lg shadow-[0_0_10px_rgba(255,0,0,0.5)] transition-all duration-300 hover:enabled:bg-red-600 hover:enabled:text-black hover:enabled:shadow-[0_0_20px_rgba(255,0,0,1)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black focus:ring-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="Submit Decryption PIN"
                    >
                        Enter
                    </button>
                </div>

                <div className="text-red-500 font-bold my-5 min-h-[35px] text-lg sm:text-2xl [text-shadow:0_0_8px_rgba(255,0,0,0.7)]">
                    {errorMessage}
                </div>

                <div className="mt-6 sm:mt-8 border-t border-yellow-700 pt-4 max-w-3xl mx-auto space-y-2">
                    <p className="text-yellow-400 text-base sm:text-lg [text-shadow:0_0_8px_rgba(255,255,0,0.6)]">
                        ⚠️ PERINGATAN: KEGAGALAN MEMATUHI AKAN MENGAKIBATKAN KUNCI SISTEM PERMANEN.
                    </p>
                    <p className="text-yellow-400/90 text-sm sm:text-base [text-shadow:0_0_8px_rgba(255,255,0,0.6)]">
                       PEMULIHAN MELALUI PEMBAYARAN (RP 1.000.000) AKAN MENJADI SATU-SATUNYA OPSI YANG TERSISA.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default App;
