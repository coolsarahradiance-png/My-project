import { it } from 'vitest'
import { passes } from './helpers'

it('все 20 тем проходятся до конца: по 5 минут', () => passes('по 5 минут', 3, 0.1, 5), 120000)
