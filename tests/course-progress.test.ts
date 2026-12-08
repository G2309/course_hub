import { describe, expect, it } from 'vitest'

import { coursePercent, formatDuration, lessonStates } from '../apps/web/src/courseProgress.js'
import type { CourseLesson, ProgressItem } from '../apps/web/src/api.js'

const lessons: CourseLesson[] = [
  { id: 'l1', title: 'Lección uno', position: 1, durationSeconds: 720, hasQuiz: true },
  { id: 'l2', title: 'Lección dos', position: 2, durationSeconds: 1560, hasQuiz: true },
  { id: 'l3', title: 'Lección tres', position: 3, durationSeconds: 0, hasQuiz: false }
]

function progressFor(lessonId: string, completed: boolean, score = completed ? 100 : 40): ProgressItem {
  return { lessonId, completed, score, updatedAt: '2026-01-01T00:00:00.000Z' }
}

describe('lessonStates', () => {
  it('abre solo la primera lección cuando no hay progreso', () => {
    const states = lessonStates(lessons, [])

    expect(states[0]).toMatchObject({ locked: false, completed: false, active: true, quizAvailable: true })
    expect(states[1]).toMatchObject({ locked: true, active: false, quizAvailable: false })
    expect(states[2]).toMatchObject({ locked: true, active: false, quizAvailable: false })
  })

  it('desbloquea la segunda lección al aprobar la primera', () => {
    const states = lessonStates(lessons, [progressFor('l1', true)])

    expect(states[0]).toMatchObject({ locked: false, completed: true, active: false, quizAvailable: true })
    expect(states[1]).toMatchObject({ locked: false, completed: false, active: true, quizAvailable: true })
    expect(states[2]).toMatchObject({ locked: true, active: false, quizAvailable: false })
  })

  it('mantiene bloqueada la segunda lección cuando se reprueba la primera', () => {
    const states = lessonStates(lessons, [progressFor('l1', false, 60)])

    expect(states[0]).toMatchObject({ locked: false, completed: false, active: true })
    expect(states[1]).toMatchObject({ locked: true, active: false })
    expect(states[2]).toMatchObject({ locked: true, active: false })
  })

  it('no habilita cuestionario en una lección sin cuestionario', () => {
    const sinQuiz: CourseLesson[] = [
      { id: 'a', title: 'A', position: 1, durationSeconds: 60, hasQuiz: true },
      { id: 'b', title: 'B', position: 2, durationSeconds: 60, hasQuiz: false },
      { id: 'c', title: 'C', position: 3, durationSeconds: 60, hasQuiz: true }
    ]
    const states = lessonStates(sinQuiz, [progressFor('a', true)])

    expect(states[1]).toMatchObject({ locked: false, quizAvailable: false, active: true })
    expect(states[2]).toMatchObject({ locked: true, quizAvailable: false })
  })

  it('ignora el progreso de lecciones que no pertenecen al curso', () => {
    const states = lessonStates(lessons, [progressFor('otro-curso-1', true), progressFor('otro-curso-2', true)])

    expect(states[0]).toMatchObject({ locked: false, completed: false, active: true })
    expect(states[1]).toMatchObject({ locked: true })
    expect(states[2]).toMatchObject({ locked: true })
  })

  it('no marca ninguna lección activa cuando todas están completadas', () => {
    const states = lessonStates(lessons, [
      progressFor('l1', true),
      progressFor('l2', true),
      progressFor('l3', true)
    ])

    expect(states.every((state) => state.completed)).toBe(true)
    expect(states.some((state) => state.active)).toBe(false)
    expect(states.every((state) => state.locked)).toBe(false)
  })

  it('el progreso fuera de orden no desbloquea ni completa la lección huérfana', () => {
    const states = lessonStates(lessons, [progressFor('l2', true)])

    expect(states[0]).toMatchObject({ locked: false, completed: false, active: true })
    expect(states[1]).toMatchObject({ locked: true, completed: false, active: false })
    expect(states[2]).toMatchObject({ locked: true, completed: false, active: false })
  })

  it('una lección sin cuestionario completada permite avanzar a la siguiente', () => {
    const sinQuiz: CourseLesson[] = [
      { id: 'a', title: 'A', position: 1, durationSeconds: 60, hasQuiz: true },
      { id: 'b', title: 'B', position: 2, durationSeconds: 60, hasQuiz: false },
      { id: 'c', title: 'C', position: 3, durationSeconds: 60, hasQuiz: true }
    ]
    const states = lessonStates(sinQuiz, [progressFor('a', true), progressFor('b', true)])

    expect(states[1]).toMatchObject({ locked: false, completed: true, quizAvailable: false })
    expect(states[2]).toMatchObject({ locked: false, completed: false, active: true, quizAvailable: true })
  })

  it('el porcentaje no cuenta lecciones bloqueadas con progreso huérfano', () => {
    const states = lessonStates(lessons, [progressFor('l2', true), progressFor('l3', true)])

    expect(coursePercent(states)).toBe(0)
    expect(coursePercent(lessonStates(lessons, [progressFor('l1', true), progressFor('l3', true)]))).toBe(33)
  })
})

describe('formatDuration', () => {
  it('muestra minutos enteros', () => {
    expect(formatDuration(720)).toBe('12 min')
    expect(formatDuration(1560)).toBe('26 min')
  })

  it('redondea a un minuto como mínimo', () => {
    expect(formatDuration(30)).toBe('1 min')
  })

  it('muestra horas y minutos en duraciones largas', () => {
    expect(formatDuration(5400)).toBe('1 h 30 min')
    expect(formatDuration(7200)).toBe('2 h')
  })

  it('devuelve texto vacío sin duración válida', () => {
    expect(formatDuration(0)).toBe('')
    expect(formatDuration(-10)).toBe('')
    expect(formatDuration(Number.NaN)).toBe('')
  })
})
