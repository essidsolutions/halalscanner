import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'tests/w001.test.ts',
      'tests/w005.test.ts',
      'tests/w006.test.ts',
      'tests/w013.test.ts',
      'tests/w014.test.ts',
      'tests/w019.test.ts',
      'tests/islamicCalendar.test.ts',
    ],
  },
});
