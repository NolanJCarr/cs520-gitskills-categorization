---
name: tests
description: Write unit and integration tests for new or changed code, then run them. Use when the user asks for tests, or after changing behaviour that has none.
---

# Unit and integration tests

<!-- RQ3 example, not tested: see docs/rq3/examples/README.md. -->

## Settings

Edit these for your project. Everything else in this skill stays the same.

| Setting | Default | Examples of other values |
|---|---|---|
| Framework and run command | Infer from the project (`package.json`, `pyproject.toml`, `go.mod`, …) | `npx vitest run`; `pytest -q`; `go test ./...`; `./mvnw test` |
| Test levels | Unit tests for logic; integration tests where code meets a database, file system or network | Unit only; a separate integration suite |
| Location and naming | Next to the code, named like the project's existing tests | `tests/` mirroring `src/`; `*_test.go`; `test_*.py` |
| Mocking | Fake or mock only the boundaries: network, external services, time, randomness | Use a real test database; no mocks |
| Fixtures | Build test data in the test or in shared helpers; reset state after each test | A factory library; a fixtures folder |
| Assertions | The framework's own assertions, as specific as possible | AssertJ; Testing Library queries |
| Coverage target | None | 80% of changed lines |

## Steps

1. **Decide what to test.** List the behaviours of the code under test: the main path, edge cases (empty, zero, maximum, invalid input) and error paths. Test behaviour, not implementation details.
2. **Pick the level** for each behaviour from the test-levels setting.
3. **Follow the project's existing tests:** their location, naming, helpers and style, as set in the settings.
4. **Write each test** around one behaviour, named for that behaviour:
   - Arrange the inputs, act once, then assert the result.
   - Keep state isolated: no order dependence, no shared mutable data, cleanup after each test.
   - Mock only what the mocking setting allows.
   - Assert specific values, not just "no error".
   - No sleeps or real clocks; control time and randomness instead.
5. **Run the tests** with the run command. Fix failures caused by the tests themselves and run again. If a test fails because the code is wrong, report it instead of changing the test to pass.
6. **Report** what you tested, what you left out and why, and the final test run.

## Example (default: Vitest)

```ts
import { describe, expect, it } from 'vitest';
import { parseDuration } from './duration';

describe('parseDuration', () => {
	it('reads minutes and seconds', () => {
		expect(parseDuration('2m30s')).toBe(150);
	});

	it('rejects an empty string', () => {
		expect(() => parseDuration('')).toThrow('empty duration');
	});
});
```
