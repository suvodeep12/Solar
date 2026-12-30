const HINTS = [
  ['Drag', 'Orbit'],
  ['Right-drag', 'Pan'],
  ['Scroll', 'Zoom'],
  ['Double-click', 'Focus'],
  ['Space', 'Play or pause'],
  ['1–5', 'Speed'],
  ['R', 'Real time'],
  ['0', 'Reset date'],
  ['[ ]', 'Previous or next body'],
  ['T', 'Textures'],
  ['Esc', 'Overview'],
] as const;

export function KeyboardHints() {
  return (
    <div className="hud-shortcuts">
      <button className="hud-button" popoverTarget="hud-shortcuts">
        Shortcuts
      </button>
      <div id="hud-shortcuts" popover="auto" className="hud-surface hud-menu">
        <dl className="hud-list">
          {HINTS.map(([input, action]) => (
            <div key={input}>
              <dt>{action}</dt>
              <dd>{input}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
