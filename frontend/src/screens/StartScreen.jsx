import { useState } from 'react';

export default function StartScreen({ onStart, loading }) {
  const [nickname, setNickname] = useState('');

  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        onStart(nickname.trim());
      }}
    >
      <h1 className="title">ClimBetter</h1>
      <p className="muted">
        Un quiz senza fine che si adatta a te. Le prime domande servono a capire il tuo livello,
        poi su ogni domanda punti quanto sei sicuro di saperla.
      </p>
      <label className="field">
        <span>Nickname</span>
        <input
          type="text"
          maxLength={30}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Come ti chiami?"
          autoFocus
        />
      </label>
      <button className="btn btn--primary" type="submit" disabled={loading}>
        {loading ? 'Avvio…' : 'Gioca'}
      </button>
    </form>
  );
}
