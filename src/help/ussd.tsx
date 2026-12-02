/**
 * A USSD screen drawn as a simple phone, from the backend's real USSD text
 * (src/help/ussd-screens.{en,sw}.json). Only React may be imported here (the docs
 * script renders it in Node).
 */
export function UssdScreen({ text, label, reply, send }: { text: string; label: string; reply: string; send: string }) {
  return (
    <div className="help-ussd" role="img" aria-label={`${label}: ${text.replace(/\n/g, " · ")}`}>
      <div className="help-ussd-phone" aria-hidden="true">
        <div className="help-ussd-screen">
          <pre className="help-ussd-text">{text}</pre>
          <div className="help-ussd-reply">
            <span className="help-ussd-input">{reply}</span>
            <span className="help-ussd-send">{send}</span>
          </div>
        </div>
        <div className="help-ussd-keys">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (
            <span key={k}>{k}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
