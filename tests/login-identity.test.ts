import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isLoginCategory, loginIdentityField, normalizeLoginIdentifier, rolesForLoginCategory } from '../lib/login-identity'

test('three login categories resolve only to their corresponding account roles', () => {
  assert.equal(isLoginCategory('ADMIN'), true)
  assert.equal(isLoginCategory('PETUGAS'), false)
  assert.deepEqual(rolesForLoginCategory('ADMIN'), ['ADMIN', 'SUPER_ADMIN', 'KEPSEK', 'KURIKULUM'])
  assert.deepEqual(rolesForLoginCategory('GURU'), ['GURU'])
  assert.deepEqual(rolesForLoginCategory('SISWA'), ['SISWA'])
  assert.equal(loginIdentityField('ADMIN'), 'email')
  assert.equal(loginIdentityField('GURU'), 'nik')
  assert.equal(loginIdentityField('SISWA'), 'nis')
})

test('student NIS is normalized case-insensitively and admin email is normalized', () => {
  assert.equal(normalizeLoginIdentifier('SISWA', '  abc-123  '), 'ABC-123')
  assert.equal(normalizeLoginIdentifier('GURU', '  1234567890123456  '), '1234567890123456')
  assert.equal(normalizeLoginIdentifier('ADMIN', ' Admin@Sekolah.id '), 'admin@sekolah.id')
})
