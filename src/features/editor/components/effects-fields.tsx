import { Button } from '~/components/ui/button'
import type { SelectionChanges } from '../controller'
import { LOOK_PRESETS, NEUTRAL_LOOK, type ImageLook, type LookPreset } from '../image-look'
import { BLEND_MODES, type BlendMode, type SelectionInfo, type ShadowSettings } from '../store'
import { Field, smallInput } from './field'

type Update = (changes: SelectionChanges) => void

const BLEND_LABELS: Record<BlendMode, string> = {
  'source-over': 'Normal',
  multiply: 'Multiply',
  screen: 'Screen',
  overlay: 'Overlay',
  darken: 'Darken',
  lighten: 'Lighten',
  'color-dodge': 'Color dodge',
  'color-burn': 'Color burn',
  'hard-light': 'Hard light',
  'soft-light': 'Soft light',
  difference: 'Difference',
  exclusion: 'Exclusion',
  hue: 'Hue',
  saturation: 'Saturation',
  color: 'Color',
  luminosity: 'Luminosity',
}

const PRESET_LABELS: Record<LookPreset, string> = {
  none: 'None',
  blackWhite: 'Black & white',
  sepia: 'Sepia',
  vintage: 'Vintage',
  kodachrome: 'Kodachrome',
  polaroid: 'Polaroid',
  technicolor: 'Technicolor',
  duotone: 'Duotone',
}

const DEFAULT_SHADOW: ShadowSettings = {
  color: '#000000',
  strength: 0.4,
  blur: 20,
  offsetX: 8,
  offsetY: 8,
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <Field label={label}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-28"
      />
    </Field>
  )
}

/** Blend mode and drop shadow: available for every kind of object. */
export function EffectFields({ selection, update }: { selection: SelectionInfo; update: Update }) {
  const shadow = selection.shadow
  const setShadow = (changes: Partial<ShadowSettings>) =>
    update({ shadow: { ...(shadow ?? DEFAULT_SHADOW), ...changes } })
  return (
    <>
      <Field label="Blend mode">
        <select
          className={`${smallInput} w-36`}
          value={selection.blendMode}
          onChange={(e) => {
            const mode = BLEND_MODES.find((m) => m === e.target.value)
            if (mode) update({ blendMode: mode })
          }}
        >
          {BLEND_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {BLEND_LABELS[mode]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Shadow">
        <input
          type="checkbox"
          checked={shadow !== null}
          onChange={(e) => update({ shadow: e.target.checked ? DEFAULT_SHADOW : null })}
        />
      </Field>
      {shadow && (
        <>
          <Field label="Shadow color">
            <input
              type="color"
              value={shadow.color}
              onChange={(e) => setShadow({ color: e.target.value })}
              className="h-7 w-10"
            />
          </Field>
          <Slider
            label="Strength"
            value={shadow.strength}
            min={0}
            max={1}
            step={0.05}
            onChange={(strength) => setShadow({ strength })}
          />
          <Slider
            label="Softness"
            value={shadow.blur}
            min={0}
            max={100}
            step={1}
            onChange={(blur) => setShadow({ blur })}
          />
          <Slider
            label="Offset X"
            value={shadow.offsetX}
            min={-60}
            max={60}
            step={1}
            onChange={(offsetX) => setShadow({ offsetX })}
          />
          <Slider
            label="Offset Y"
            value={shadow.offsetY}
            min={-60}
            max={60}
            step={1}
            onChange={(offsetY) => setShadow({ offsetY })}
          />
        </>
      )}
    </>
  )
}

/** Image filters: a colour preset plus adjustments. */
export function LookFields({ look, update }: { look: ImageLook; update: Update }) {
  const set = (changes: Partial<ImageLook>) => update({ look: { ...look, ...changes } })
  return (
    <>
      <p className="text-muted-foreground text-xs">Look</p>
      <Field label="Filter">
        <select
          className={`${smallInput} w-36`}
          value={look.preset}
          onChange={(e) => {
            const preset = LOOK_PRESETS.find((p) => p === e.target.value)
            if (preset) set({ preset })
          }}
        >
          {LOOK_PRESETS.map((preset) => (
            <option key={preset} value={preset}>
              {PRESET_LABELS[preset]}
            </option>
          ))}
        </select>
      </Field>
      {look.preset === 'duotone' && (
        <>
          <Field label="Shadows">
            <input
              type="color"
              value={look.dark}
              onChange={(e) => set({ dark: e.target.value })}
              className="h-7 w-10"
            />
          </Field>
          <Field label="Highlights">
            <input
              type="color"
              value={look.light}
              onChange={(e) => set({ light: e.target.value })}
              className="h-7 w-10"
            />
          </Field>
        </>
      )}
      <Slider
        label="Brightness"
        value={look.brightness}
        min={-1}
        max={1}
        step={0.02}
        onChange={(brightness) => set({ brightness })}
      />
      <Slider
        label="Contrast"
        value={look.contrast}
        min={-1}
        max={1}
        step={0.02}
        onChange={(contrast) => set({ contrast })}
      />
      <Slider
        label="Saturation"
        value={look.saturation}
        min={-1}
        max={1}
        step={0.02}
        onChange={(saturation) => set({ saturation })}
      />
      <Slider
        label="Blur"
        value={look.blur}
        min={0}
        max={1}
        step={0.02}
        onChange={(blur) => set({ blur })}
      />
      <Slider
        label="Grain"
        value={look.grain}
        min={0}
        max={1}
        step={0.02}
        onChange={(grain) => set({ grain })}
      />
      <Button size="sm" variant="ghost" onClick={() => update({ look: { ...NEUTRAL_LOOK } })}>
        Reset look
      </Button>
    </>
  )
}
