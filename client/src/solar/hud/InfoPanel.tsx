import type { ReactNode } from 'react';
import { bodyById, moonById } from '../bodies/jpl.ts';
import type { BodySpec, StarSpec } from '../bodies/jpl.ts';
import { useUiStore } from '../simulation/uiStore.ts';

type Spec = BodySpec | StarSpec;

function isStar(spec: Spec): spec is StarSpec {
  return spec.kind === 'star';
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Panel({
  name,
  kind,
  fact,
  children,
}: {
  name: string;
  kind: string;
  fact?: string;
  children: ReactNode;
}) {
  const select = useUiStore((s) => s.select);
  return (
    <section aria-label={name} className="hud-surface hud-info">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">{name}</h2>
          <p className="hud-muted">{kind}</p>
        </div>
        <button
          className="hud-button hud-icon -mt-1.5 -mr-2"
          onClick={() => select(null)}
          aria-label="Close"
          title="Close (Esc)"
        >
          <svg
            viewBox="0 0 16 16"
            width="16"
            height="16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m3.5 3.5 9 9m0-9-9 9" />
          </svg>
        </button>
      </div>
      {fact && <p className="mt-3 leading-relaxed text-slate-200">{fact}</p>}
      <dl className="hud-list mt-3">{children}</dl>
    </section>
  );
}

export function InfoPanel() {
  const selectedId = useUiStore((s) => s.selectedId);
  const spec = selectedId ? bodyById(selectedId) : undefined;
  const moonRef = spec || !selectedId ? undefined : moonById(selectedId);

  if (moonRef) {
    const { parent, moon } = moonRef;
    return (
      <Panel name={moon.name} kind={`Moon of ${parent.name}`}>
        <Row label="Radius" value={`${moon.radiusKm.toLocaleString()} km`} />
        <Row
          label="Distance"
          value={`${moon.distancePlanetRadii.toFixed(1)} R\u00a0\u00b7\u00a0${(moon.distancePlanetRadii * parent.radiusKm).toLocaleString(undefined, { maximumSignificantDigits: 3 })} km`}
        />
        <Row label="Orbit" value={`${moon.periodDays.toLocaleString()} days`} />
      </Panel>
    );
  }

  if (!spec) return null;
  const kind = isStar(spec) ? 'Star' : spec.kind === 'dwarf' ? 'Dwarf planet' : 'Planet';

  return (
    <Panel name={spec.name} kind={kind} fact={spec.fact}>
      <Row label="Radius" value={`${spec.radiusKm.toLocaleString()} km`} />
      {isStar(spec) ? (
        <>
          <Row label="Day" value={`${Math.abs(spec.rotationPeriodHours).toFixed(1)} h`} />
          <Row label="Gravity" value={spec.gravity} />
        </>
      ) : (
        <>
          <Row label="Orbit" value={`${spec.distanceAu.toLocaleString()} AU`} />
          <Row label="Year" value={`${spec.periodDays.toLocaleString()} days`} />
          <Row label="Eccentricity" value={spec.eccentricity.toFixed(4)} />
          <Row label="Inclination" value={`${spec.inclinationDeg}\u00b0`} />
          <Row label="Axial tilt" value={`${spec.axialTiltDeg.toFixed(1)}\u00b0`} />
          <Row
            label="Day"
            value={`${Math.abs(spec.rotationPeriodHours).toFixed(1)} h${spec.rotationPeriodHours < 0 ? ' (retrograde)' : ''}`}
          />
          <Row label="Gravity" value={spec.gravity} />
          <Row label="Moons" value={String(spec.moonsCount)} />
        </>
      )}
    </Panel>
  );
}
