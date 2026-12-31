import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { PICKER_FONTS, type FontCategory } from '~/lib/fonts'
import type { SelectionChanges } from '../controller'
import { useEditorStore, type SelectionInfo } from '../store'
import { useEditorController } from './editor-context'
import { EffectFields, LookFields } from './effects-fields'
import { Field, smallInput } from './field'

const CATEGORY_LABELS: Record<FontCategory, string> = {
  sans: 'Sans serif',
  serif: 'Serif',
  display: 'Display',
  handwriting: 'Handwriting',
  mono: 'Monospace',
}

function toHex(color: string | undefined, fallback: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback
}

export function PropertiesPanel() {
  const controller = useEditorController()
  const selection = useEditorStore((s) => s.selection)
  const background = useEditorStore((s) => s.background)

  const update = (changes: SelectionChanges) => void controller?.updateSelection(changes)

  return (
    <div className="flex flex-col gap-4 p-3">
      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold tracking-wide uppercase">Page</h3>
        <Field label="Background">
          <input
            type="color"
            value={toHex(background, '#ffffff')}
            onChange={(e) => controller?.setBackground(e.target.value)}
            className="h-7 w-10"
          />
        </Field>
      </section>

      {selection && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wide uppercase">
            {selection.kind === 'multiple' ? 'Selection' : selection.kind}
          </h3>
          {selection.kind === 'text' && <TextFields selection={selection} update={update} />}
          {(selection.kind === 'shape' || selection.kind === 'line') && (
            <ShapeFields selection={selection} update={update} />
          )}
          {selection.kind === 'image' && selection.look && (
            <LookFields look={selection.look} update={update} />
          )}
          {selection.kind === 'image' && selection.crop && (
            <CropFields crop={selection.crop} update={update} />
          )}
          <Field label="Opacity">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={selection.opacity}
              onChange={(e) => update({ opacity: Number(e.target.value) })}
              className="w-28"
            />
          </Field>
          <EffectFields selection={selection} update={update} />
        </section>
      )}
      {!selection && (
        <p className="text-muted-foreground text-xs">
          Select something on the page to change it, or add text, images and shapes from the
          toolbar.
        </p>
      )}
    </div>
  )
}

type FieldsProps = { selection: SelectionInfo; update: (changes: SelectionChanges) => void }

function TextFields({ selection, update }: FieldsProps) {
  const categories = Object.keys(CATEGORY_LABELS) as FontCategory[]
  const current = selection.fontFamily
  // A font no longer offered (or a system font) still shows as the current choice.
  const offered = PICKER_FONTS.some((font) => font.family === current)
  return (
    <>
      <Field label="Font">
        <select
          className={`${smallInput} w-36`}
          value={current}
          onChange={(e) => update({ fontFamily: e.target.value })}
        >
          {current && !offered && <option value={current}>{current}</option>}
          {categories.map((category) => {
            const fonts = PICKER_FONTS.filter((f) => f.category === category)
            if (fonts.length === 0) return null
            return (
              <optgroup key={category} label={CATEGORY_LABELS[category]}>
                {fonts.map((font) => (
                  <option key={font.family} value={font.family}>
                    {font.family}
                  </option>
                ))}
              </optgroup>
            )
          })}
        </select>
      </Field>
      <Field label="Size">
        <input
          type="number"
          min={4}
          max={800}
          className={`${smallInput} w-20`}
          value={Math.round(selection.fontSize ?? 48)}
          onChange={(e) => {
            const size = Number(e.target.value)
            if (size >= 4 && size <= 800) update({ fontSize: size })
          }}
        />
      </Field>
      <Field label="Color">
        <input
          type="color"
          value={toHex(selection.fill, '#111111')}
          onChange={(e) => update({ fill: e.target.value })}
          className="h-7 w-10"
        />
      </Field>
      <div className="flex gap-1">
        <Button
          size="sm"
          variant={selection.bold ? 'secondary' : 'ghost'}
          aria-pressed={selection.bold}
          onClick={() => update({ bold: !selection.bold })}
          className="font-bold"
        >
          B
        </Button>
        <Button
          size="sm"
          variant={selection.italic ? 'secondary' : 'ghost'}
          aria-pressed={selection.italic}
          onClick={() => update({ italic: !selection.italic })}
          className="italic"
        >
          I
        </Button>
        <Button
          size="sm"
          variant={selection.underline ? 'secondary' : 'ghost'}
          aria-pressed={selection.underline}
          onClick={() => update({ underline: !selection.underline })}
          className="underline"
        >
          U
        </Button>
      </div>
      <div className="flex gap-1">
        {(
          [
            ['left', AlignLeft],
            ['center', AlignCenter],
            ['right', AlignRight],
            ['justify', AlignJustify],
          ] as const
        ).map(([align, Icon]) => (
          <Button
            key={align}
            size="icon-sm"
            variant={selection.textAlign === align ? 'secondary' : 'ghost'}
            aria-label={`Align ${align}`}
            aria-pressed={selection.textAlign === align}
            onClick={() => update({ textAlign: align })}
          >
            <Icon />
          </Button>
        ))}
      </div>
      <Field label="Line spacing">
        <input
          type="range"
          min={0.7}
          max={3}
          step={0.05}
          value={selection.lineHeight ?? 1.2}
          onChange={(e) => update({ lineHeight: Number(e.target.value) })}
          className="w-28"
        />
      </Field>
      <Field label="Letter spacing">
        <input
          type="range"
          min={-200}
          max={1000}
          step={10}
          value={selection.charSpacing ?? 0}
          onChange={(e) => update({ charSpacing: Number(e.target.value) })}
          className="w-28"
        />
      </Field>
    </>
  )
}

function ShapeFields({ selection, update }: FieldsProps) {
  return (
    <>
      {selection.kind === 'shape' && (
        <Field label="Fill">
          <input
            type="color"
            value={toHex(selection.fill, '#d6d3d1')}
            onChange={(e) => update({ fill: e.target.value })}
            className="h-7 w-10"
          />
        </Field>
      )}
      <Field label={selection.kind === 'line' ? 'Color' : 'Outline'}>
        <input
          type="color"
          value={toHex(selection.stroke, '#111111')}
          onChange={(e) => update({ stroke: e.target.value })}
          className="h-7 w-10"
        />
      </Field>
      <Field label={selection.kind === 'line' ? 'Thickness' : 'Outline width'}>
        <input
          type="number"
          min={0}
          max={200}
          className={`${smallInput} w-20`}
          value={selection.strokeWidth ?? 0}
          onChange={(e) => update({ strokeWidth: Math.max(0, Number(e.target.value)) })}
        />
      </Field>
    </>
  )
}

function CropFields({
  crop,
  update,
}: {
  crop: NonNullable<SelectionInfo['crop']>
  update: (changes: SelectionChanges) => void
}) {
  const sides = ['left', 'top', 'right', 'bottom'] as const
  return (
    <>
      <p className="text-muted-foreground text-xs">Crop (%)</p>
      {sides.map((side) => (
        <Field key={side} label={side[0]?.toUpperCase() + side.slice(1)}>
          <input
            type="range"
            min={0}
            max={90}
            step={1}
            value={Math.round(crop[side])}
            onChange={(e) => update({ crop: { ...crop, [side]: Number(e.target.value) } })}
            className="w-28"
          />
        </Field>
      ))}
    </>
  )
}
