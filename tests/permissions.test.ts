import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canAccessArea, canAccessClass, canManageContent, isRole, usesPrivatePractice } from '../lib/permissions'
import { parseAssessmentQuestions, parseAttemptAnswers, parseQuestionOptions } from '../lib/assessment'
import { parseSelectedIds } from '../lib/school'
import { MENU } from '../lib/menu'

test('Super Admin can access each learning and school area', () => {
  for (const path of ['/admin', '/guru/materi', '/siswa/tugas']) {
    assert.equal(canAccessArea('SUPER_ADMIN', path), true)
  }
})

test('Admin, Guru, and Siswa keep separate route scopes', () => {
  assert.equal(canAccessArea('ADMIN', '/guru/tugas'), true)
  assert.equal(canAccessArea('ADMIN', '/siswa/tugas'), true)
  assert.equal(canAccessArea('GURU', '/admin'), false)
  assert.equal(canAccessArea('GURU', '/siswa/tugas'), false)
  assert.equal(canAccessArea('SISWA', '/guru'), false)
})

test('role menus expose expected pages without granting leadership edit routes', () => {
  for (const role of ['SUPER_ADMIN', 'ADMIN'] as const) {
    const routes = MENU[role].map(([href]) => href)
    assert.ok(routes.includes('/guru/materi'))
    assert.ok(routes.includes('/guru/tugas'))
    assert.ok(routes.includes('/guru/assessmen'))
    assert.ok(routes.includes('/siswa/tugas'))
    assert.ok(routes.includes('/siswa/assessmen'))
  }
  for (const role of ['KEPSEK', 'KURIKULUM'] as const) {
    const routes = MENU[role].map(([href]) => href)
    assert.deepEqual(routes, [
      '/pimpinan',
      '/pimpinan/kelas',
      '/pimpinan/akun',
      '/pimpinan/mapel',
      '/pimpinan/asesmen',
      '/pimpinan/nilai',
    ])
    assert.equal(canAccessArea(role, '/pimpinan/asesmen'), true)
    assert.equal(canAccessArea(role, '/admin/kelas'), false)
  }
})

test('Teacher content rights require both ownership and an active assignment', () => {
  assert.equal(canManageContent('GURU', 7, 7, true), true)
  assert.equal(canManageContent('GURU', 7, 7, false), false)
  assert.equal(canManageContent('GURU', 7, 8, true), false)
  assert.equal(canManageContent('SUPER_ADMIN', 7, 8, false), true)
})

test('Students stay within their own class while Super Admin can inspect any class', () => {
  assert.equal(canAccessClass('SISWA', 10, 10, false), true)
  assert.equal(canAccessClass('SISWA', 10, 11, false), false)
  assert.equal(canAccessClass('GURU', null, 11, false), false)
  assert.equal(canAccessClass('SUPER_ADMIN', null, 11, false), true)
})

test('role validation keeps unknown values out and preserves leadership-only scope', () => {
  assert.equal(isRole('KEPSEK'), true)
  assert.equal(isRole('PETUGAS'), false)
  assert.equal(canAccessArea('KEPSEK', '/pimpinan/nilai'), true)
  assert.equal(canAccessArea('KEPSEK', '/admin'), false)
  assert.equal(canAccessArea('KURIKULUM', '/guru'), false)
})

test('Admin and Super Admin practice records remain distinct from student attempts', () => {
  assert.equal(usesPrivatePractice('ADMIN'), true)
  assert.equal(usesPrivatePractice('SUPER_ADMIN'), true)
  assert.equal(usesPrivatePractice('SISWA'), false)
})

test('assessment question parsing validates keys and keeps JSON answers typed', () => {
  assert.deepEqual(parseAssessmentQuestions('2 + 2? | 3 | 4 | B'), [
    { teks: '2 + 2?', opsi: ['3', '4'], kunci: 1 },
  ])
  assert.throws(() => parseAssessmentQuestions('2 + 2? | 3 | 4 | Z'), /kunci jawaban/)
  assert.deepEqual(parseQuestionOptions(['3', '4']), ['3', '4'])
  assert.deepEqual(parseAttemptAnswers({ '12': 1 }), { '12': 1 })
  assert.throws(() => parseAttemptAnswers({ '12': -1 }), /format yang tidak valid/)
})

test('bulk class selection deduplicates IDs and rejects invalid or oversized input', () => {
  assert.deepEqual(parseSelectedIds(['4', '4', '7'], 'rombel'), [4, 7])
  assert.throws(() => parseSelectedIds(['0'], 'rombel'), /tidak valid/)
  assert.throws(() => parseSelectedIds(['1', '2'], 'rombel', 1), /Maksimal/)
})
