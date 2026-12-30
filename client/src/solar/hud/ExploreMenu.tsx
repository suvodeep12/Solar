import { MOMENTS } from '../simulation/presets.ts';
import { useTimeStore } from '../simulation/timeStore.ts';
import { useUiStore } from '../simulation/uiStore.ts';
import { TextureToggle } from './TextureToggle.tsx';

const MENU_ID = 'hud-explore';

export function ExploreMenu() {
  const reset = useTimeStore((s) => s.reset);
  // Items that move the camera or clock also close the menu, so the result is visible.
  const closes = { popoverTarget: MENU_ID, popoverTargetAction: 'hide' } as const;

  return (
    <>
      <button className="hud-button" popoverTarget={MENU_ID}>
        Explore
      </button>
      <div id={MENU_ID} popover="auto" className="hud-surface hud-menu">
        <h2 className="hud-heading">Moments</h2>
        {MOMENTS.map((moment) => (
          <button
            key={moment.id}
            {...closes}
            className="hud-button"
            onClick={() => {
              useTimeStore.setState({
                days: moment.days,
                moonDays: moment.days,
                speed: moment.speed ?? 1,
                mode: moment.paused ? 'paused' : 'simulated',
              });
              useUiStore.getState().select(moment.focusId);
            }}
          >
            {moment.label}
          </button>
        ))}
        <h2 className="hud-heading">View</h2>
        <button
          {...closes}
          className="hud-button"
          onClick={() => {
            // A view is an absolute pose: drop any selection first so the
            // follow doesn't re-aim at it as soon as the flight lands.
            useUiStore.getState().select(null);
            useUiStore.getState().setView('galactic-band');
          }}
        >
          Galactic band
        </button>
        <button {...closes} className="hud-button" onClick={reset} title="Reset date (0)">
          Reset date
        </button>
        <h2 className="hud-heading">Textures</h2>
        <TextureToggle />
      </div>
    </>
  );
}
