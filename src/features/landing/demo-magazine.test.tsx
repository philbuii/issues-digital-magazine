import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { BookView } from '~/features/viewer3d/book-view'
import { EXAMPLE_SPREADS } from '~/features/viewer3d/example-magazine'
import { DemoMagazine } from './demo-magazine'

// Stands in for the 3D scene: shows the view and lets a test report page turns.
let report: (view: BookView) => void = () => {}
vi.mock('~/features/viewer3d/magazine-3d', () => ({
  default: (props: { view: BookView; onViewChange: (view: BookView) => void }) => {
    report = props.onViewChange
    return <output>{props.view.flipped}</output>
  },
}))

const LAST = EXAMPLE_SPREADS.length + 1
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const flipped = () => Number(screen.getByRole('status').textContent)
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private onEntries: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.onEntries([{ isIntersecting: true }])
      }
      disconnect() {}
    },
  )
  render(<DemoMagazine />)
  await screen.findByRole('status')
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the arrows turn one page on and back', () => {
  press('Next page')
  press('Next page')
  expect(flipped()).toBe(2)
  press('Previous page')
  expect(flipped()).toBe(1)
})

test('flips through to the back cover, stops, and starts over from the front', () => {
  press('Flip through')
  expect(flipped()).toBe(1)
  for (let page = 2; page <= LAST; page++) {
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeNull()
    wait(1800)
    expect(flipped()).toBe(page)
  }
  expect(screen.queryByRole('button', { name: 'Flip through' })).not.toBeNull()
  wait(10_000)
  expect(flipped()).toBe(LAST)
  press('Flip through')
  expect(flipped()).toBe(0)
  wait(1800)
  expect(flipped()).toBe(1)
})

test('pause and touching the magazine stop the flipping', () => {
  press('Flip through')
  press('Pause')
  wait(10_000)
  expect(flipped()).toBe(1)

  press('Flip through')
  fireEvent.pointerDown(screen.getByRole('status'))
  wait(10_000)
  expect(flipped()).toBe(2)
})

test('ignores late reports after a press on the bar, but not page turns by hand', () => {
  press('Flip through')
  wait(1800)
  act(() => report({ flipped: 1, side: 'left' }))
  expect(flipped()).toBe(2)

  fireEvent.pointerDown(screen.getByRole('status'))
  act(() => report({ flipped: 1, side: 'left' }))
  expect(flipped()).toBe(1)
})
