import { ALL_BODIES } from '../bodies/jpl.ts';
import { useUiStore } from '../simulation/uiStore.ts';

const MENU_ID = 'hud-planets';

/** The Sun, planets, then dwarf planets; picking one flies there. */
export function PlanetsMenu() {
  const selectedId = useUiStore((s) => s.selectedId);
  const select = useUiStore((s) => s.select);
  const closes = { popoverTarget: MENU_ID, popoverTargetAction: 'hide' } as const;

  return (
    <>
      <button className="hud-button" popoverTarget={MENU_ID}>
        Planets
      </button>
      <div id={MENU_ID} popover="auto" className="hud-surface hud-menu">
        <button
          {...closes}
          className="hud-button"
          title="Overview (Esc)"
          onClick={() => select(null)}
        >
          Whole system
        </button>
        {ALL_BODIES.map((body) => (
          <button
            key={body.id}
            {...closes}
            className="hud-button hud-place"
            aria-current={selectedId === body.id}
            onClick={() => select(body.id)}
          >
            {body.name}
            {body.kind !== 'star' && (
              <span className="hud-muted">{body.distanceAu.toFixed(1)} AU</span>
            )}
          </button>
        ))}
      </div>
    </>
  );
}
