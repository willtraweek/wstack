# Types that match their guarantees

These examples use strict TypeScript with `noUncheckedIndexedAccess`. Follow an
existing repository's schema and brand conventions. The dependency-free parsers
below show the validation itself, not a requirement to replace an existing schema.

## Validate duration values

`{ start: Date; durationMs: number }` accepts a negative duration. Representing the
end as an offset does not enforce nonnegativity or finite arithmetic. Here the
constructor validates the input before its private brand assertion:

```ts
declare const durationBrand: unique symbol;
type DurationMs = number & { readonly [durationBrand]: true };

function parseDurationMs(input: unknown): DurationMs {
  if (typeof input !== "number" || !Number.isFinite(input) || input < 0) {
    throw new RangeError("Expected a finite nonnegative duration");
  }
  return input as DurationMs;
}

function rangeEnd(start: Date, durationMs: DurationMs): Date {
  const end = new Date(start.getTime() + durationMs);
  if (!Number.isFinite(end.getTime())) throw new RangeError("Invalid range end");
  return end;
}
```

Keep the constructor and brand in their owning module. The brand is a compile-time
distinction, not a runtime seal: a caller can bypass it with an assertion. An
invalid start date or an out-of-range sum is rejected by `rangeEnd` separately.
Immutability and lifecycle assumptions still need to hold after parsing.

## Nonempty does not mean every index exists

```ts
type NonEmpty<T> = readonly [T, ...T[]];

function first<T>(values: NonEmpty<T>): T {
  return values[0];
}

function atIndex<T>(values: NonEmpty<T>, index: number): T | undefined {
  return values[index];
}
```

The known first element makes `first` total. Arbitrary indexing, including a
random numeric index, keeps an optional result. For exact indexed selection,
validate a bounded integer and handle a missing value explicitly; nonemptiness
alone proves neither. Do not use truthiness to detect absence when valid elements
can themselves be false, zero, null or undefined.
Construct tuples without unsafe casts and avoid mutation through other aliases.
For sums where an empty input means zero, `number[]` with a zero accumulator is
already sufficient. Pairs such as `readonly (readonly [T, T])[]` encode grouping,
not constraints on the elements themselves.

## Convert transport data into the domain

```ts
type JobDto = { state: "queued" | "done"; completedAt: string | null };
type Job =
  | { kind: "queued" }
  | { kind: "done"; completedAt: Date };

function parseJobDto(input: unknown): JobDto {
  if (typeof input !== "object" || input === null ||
      !("state" in input) || !("completedAt" in input)) {
    throw new TypeError("Expected job fields");
  }
  const { state, completedAt } = input;
  if (state !== "queued" && state !== "done") throw new TypeError("Invalid state");
  if (completedAt !== null && typeof completedAt !== "string") {
    throw new TypeError("Invalid timestamp representation");
  }
  return { state, completedAt };
}

function toJob(dto: JobDto): Job {
  if (dto.state === "queued") {
    if (dto.completedAt !== null) throw new TypeError("Queued job has completion");
    return { kind: "queued" };
  }
  if (dto.completedAt === null) throw new TypeError("Done job lacks completion");
  const completedAt = new Date(dto.completedAt);
  if (!Number.isFinite(completedAt.getTime())) throw new TypeError("Invalid date");
  return { kind: "done", completedAt };
}

function describeJob(job: Job): string {
  switch (job.kind) {
    case "queued": return "Queued";
    case "done": return job.completedAt.toISOString();
    default: {
      const unhandled: never = job;
      return unhandled;
    }
  }
}
```

`parseJobDto` checks the wire representation; `toJob` enforces domain combinations
and constructs dates. Use the protocol's timestamp parser if it requires a format
stricter than JavaScript's date parser. Follow the protocol's deliberate policy on
unknown fields rather than universally ignoring them. A generated DTO or a schema
inference type belongs to transport; the domain union owns the stronger invariant.

`satisfies` checks a literal's assignability; it does not parse an incoming value.
Its contextual typing can affect inference, so inspect the inferred result instead
of promising that every literal will remain narrow in every context.
