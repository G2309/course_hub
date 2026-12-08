import type { CourseLesson, ProgressItem } from './api'

export type LessonState = {
  lessonId: string
  locked: boolean
  completed: boolean
  active: boolean
  quizAvailable: boolean
}

export function lessonStates(lessons: CourseLesson[], progressItems: ProgressItem[]): LessonState[] {
  const completedIds = new Set(
    progressItems.filter((item) => item.completed).map((item) => item.lessonId)
  )
  let unlocked = true
  const states = lessons.map((lesson) => {
    const completed = unlocked && completedIds.has(lesson.id)
    const state = {
      lessonId: lesson.id,
      locked: !unlocked,
      completed,
      active: false,
      quizAvailable: unlocked && lesson.hasQuiz
    }
    unlocked = completed
    return state
  })
  const activeIndex = states.findIndex((state) => !state.locked && !state.completed)
  return states.map((state, index) => ({ ...state, active: index === activeIndex }))
}

export function coursePercent(states: LessonState[]): number {
  if (states.length === 0) return 0
  return Math.round((states.filter((state) => state.completed).length / states.length) * 100)
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const totalMinutes = Math.max(1, Math.round(seconds / 60))
  if (totalMinutes < 60) return `${totalMinutes} min`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}
