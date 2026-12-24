import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { REPO_ROOT } from "./source-scan.ts";

// D-CF1-16, DUAL-03: CI runs the behavioral tests as cucumber-js scenario
// shards of each profile, while a local `npm run test:cucumber` runs every
// scenario under every profile. cucumber-js passes a shard past the total
// without running a scenario, so a missing or mistyped shard drops scenarios
// from CI without a failure, and a local run does not show it. A profile with
// no leg never runs in CI at all.

const CUCUMBER_CONFIG_REL = "cucumber.json";

// cucumber's own name for the profile a run without `--profile` uses, which
// repeats the adapter profile and gets no CI leg of its own.
const DEFAULT_PROFILE = "default";

// A matrix item that names no shard.
const NO_SHARD = "(no shard)";

const EXPECTED_COMMAND =
  'npm run test:cucumber:profile -- --profile "$PROFILE" --shard "$SHARD" features';

interface Leg {
  readonly profile: string;
  readonly shard: string;
}

// The lines of one job, up to the next job.
function jobLines(workflow: string, workflowRel: string, jobId: string): readonly string[] {
  const lines = workflow.split("\n");
  const start = lines.indexOf(`  ${jobId}:`);
  assert.notEqual(start, -1, `${workflowRel} has no ${jobId} job`);
  const end = lines.findIndex((line, index) => index > start && /^ {2}\S/.test(line));
  return lines.slice(start + 1, end === -1 ? lines.length : end);
}

// Each matrix item with a `profile:` line is a leg, and the `shard:` line after
// it names its shard. A new matrix item or another profile ends the leg, so a
// leg without a shard shows up as one.
function behavioralLegs(lines: readonly string[]): readonly Leg[] {
  const legs: Leg[] = [];
  let profile: string | undefined;
  const endLeg = (shard: string): void => {
    if (profile !== undefined) {
      legs.push({ profile, shard });
    }

    profile = undefined;
  };

  for (const line of lines) {
    const item = /^\s*- /.test(line);
    const profileMatch = /^\s*(?:- )?profile: (\S+)$/.exec(line);
    const shardMatch = /^\s*(?:- )?shard: (\S+)$/.exec(line);
    if (item || profileMatch !== null) {
      endLeg(NO_SHARD);
    }

    if (profileMatch !== null) {
      profile = profileMatch[1];
    } else if (shardMatch?.[1] !== undefined) {
      endLeg(shardMatch[1]);
    }
  }

  endLeg(NO_SHARD);
  return legs;
}

function cucumberCommands(lines: readonly string[]): readonly string[] {
  return lines.flatMap((line) => {
    const run = /^\s*run: (.*cucumber.*)$/.exec(line);
    return run?.[1] === undefined ? [] : [run[1].trim()];
  });
}

async function cucumberProfiles(): Promise<readonly string[]> {
  const config: unknown = JSON.parse(
    await readFile(path.join(REPO_ROOT, CUCUMBER_CONFIG_REL), "utf8"),
  );
  assert.ok(
    typeof config === "object" && config !== null,
    `${CUCUMBER_CONFIG_REL} is not an object`,
  );
  return Object.keys(config)
    .filter((profile) => profile !== DEFAULT_PROFILE)
    .sort();
}

function shardsByProfile(legs: readonly Leg[]): Record<string, readonly string[]> {
  const shards: Record<string, string[]> = {};
  for (const { profile, shard } of legs) {
    (shards[profile] ??= []).push(shard);
  }

  return Object.fromEntries(
    Object.entries(shards).map(([profile, names]) => [profile, names.sort()]),
  );
}

// Exactly 1/n to n/n for each profile, with n the number of its legs. A
// profile without a leg expects one, so it shows up as a difference too.
function completeShards(
  profiles: readonly string[],
  legs: readonly Leg[],
): Record<string, readonly string[]> {
  return Object.fromEntries(
    profiles.map((profile) => {
      const total = Math.max(1, legs.filter((leg) => leg.profile === profile).length);
      const names = Array.from({ length: total }, (_, index) => `${index + 1}/${total}`);
      return [profile, names.sort()];
    }),
  );
}

for (const { workflowRel, jobId } of [
  { workflowRel: ".github/workflows/ci.yml", jobId: "behavioral" },
  { workflowRel: ".github/workflows/canary-pi.yml", jobId: "canary" },
]) {
  test(`D-CF1-16, DUAL-03: the ${jobId} job of ${workflowRel} runs the shards 1/n to n/n of each profile over features`, async () => {
    // arrange
    const workflow = await readFile(path.join(REPO_ROOT, workflowRel), "utf8");
    const lines = jobLines(workflow, workflowRel, jobId);
    const profiles = await cucumberProfiles();

    // act
    const legs = behavioralLegs(lines);
    const commands = cucumberCommands(lines);

    // assert
    assert.deepStrictEqual(
      shardsByProfile(legs),
      completeShards(profiles, legs),
      `the ${jobId} matrix of ${workflowRel} must run exactly the shards 1/n to n/n of each profile of ${CUCUMBER_CONFIG_REL}`,
    );
    assert.deepStrictEqual(
      commands,
      [EXPECTED_COMMAND],
      `the ${jobId} job of ${workflowRel} must run its cucumber profile and shard over features`,
    );
  });
}
