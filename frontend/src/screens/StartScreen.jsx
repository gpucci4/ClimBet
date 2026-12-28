import { useEffect, useRef, useState } from 'react';
import { buildTitleScene } from '../title/titleScene.js';
import { isMuted, setMuted, startMusic } from '../title/music.js';
import { suona } from '../title/sfx.js';
import '../title/title.css';

// Schermata titolo animata (da ClimBetter_schermata_animata.html).
// 1) "PREMI PER INIZIARE" → parte la musica e compare il riquadro del nickname
// 2) "GIOCA" → avvia la partita
export default function StartScreen({ onStart, loading, error }) {
  const worldRef = useRef(null);
  const sceneRef = useRef(null);
  const [started, setStarted] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [nickname, setNickname] = useState('');

  useEffect(() => {
    const scene = buildTitleScene(worldRef.current);
    sceneRef.current = scene;
    return () => scene.destroy(); // la musica invece continua nelle altre schermate
  }, []);

  const startedRef = useRef(false);
  const begin = () => {
    if (startedRef.current) return; // il click sul pulsante arriva anche al palco
    startedRef.current = true;
    setStarted(true);
    startMusic();
    sceneRef.current?.burst();
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div className="title-screen">
      <div className="title-frame">
        <div id="stage" className={started ? 'is-started' : ''} onClick={begin}>
          <div id="world" ref={worldRef} />
          {!started && (
            <button id="start" type="button" onClick={begin} autoFocus>
              PREMI PER INIZIARE
            </button>
          )}
          {started && (
            <button
              id="mute"
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Attiva musica ed effetti' : 'Disattiva musica ed effetti'}
              title="Audio on/off"
            >
              {muted ? '×' : '♪'}
            </button>
          )}
        </div>

        {error && (
          <div className="title-error" role="alert">
            {error}
          </div>
        )}

        {started && (
          <form
            className="title-panel"
            onSubmit={(e) => {
              e.preventDefault();
              suona('avanti');
              onStart(nickname.trim());
            }}
          >
            <input
              type="text"
              maxLength={30}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="NICKNAME"
              aria-label="Nickname"
              autoFocus
            />
            <button type="submit" disabled={loading}>
              {loading ? '...' : 'GIOCA'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
