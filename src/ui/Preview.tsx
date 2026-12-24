import { memo, useMemo } from 'react'
import type { Clef, Exercise } from '../music/lessons.ts'
import { staffLayout } from './staff-layout.ts'
import { Staff } from './Staff.tsx'

/** The first few notes of an exercise, small. */
export const Preview = memo(function Preview({ clef, exercise }: { clef: Clef; exercise: Exercise }) {
  const { steps, layout } = useMemo(() => {
    const steps = exercise.steps.slice(0, 3)
    return { steps, layout: staffLayout(clef, steps, false) }
  }, [clef, exercise])
  return (
    <span className="preview" aria-hidden="true">
      <Staff clef={clef} music={exercise.key} steps={steps} layout={layout} scale={clef === 'grand' ? 0.52 : 0.75} />
    </span>
  )
})
