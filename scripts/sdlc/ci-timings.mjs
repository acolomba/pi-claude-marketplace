// fallow-ignore-file unused-file -- a person runs this from the command line to measure CI
/**
 * @fileoverview Prints how long the CI and Lint workflows take: wall time and
 * runner time per event, the job that finished last, and each job's slow steps.
 *
 * node scripts/sdlc/ci-timings.mjs [--runs 100] [--branch <name>] [--since <ISO date>]
 *
 * It reads the GitHub Actions API through `gh api`, needs an authenticated
 * `gh`, and changes nothing. Only successful runs count, because a failed or
 * cancelled run stops early.
 */
import { execFile } from "node:child_process";
import { parseArgs, promisify } from "node:util";

const execFileAsync = promisify(execFile);
const WORKFLOWS = new Set(["CI", "Lint"]);
const RUNS_PER_PAGE = 100;
const PARALLEL_REQUESTS = 8;
const MIN_STEP_SECONDS = 2;

/** Collects samples under a key and gives their median. */
class Samples {
  #values = new Map();

  add(key, value) {
    const values = this.#values.get(key) ?? [];
    values.push(value);
    this.#values.set(key, values);
  }

  keys() {
    return [...this.#values.keys()].sort();
  }

  count(key) {
    return this.#values.get(key).length;
  }

  median(key) {
    const sorted = this.#values.get(key).toSorted((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  }

  describe(key) {
    const values = this.#values.get(key);
    const range = `${Math.min(...values).toFixed(0)}-${Math.max(...values).toFixed(0)}`;
    return `${this.median(key).toFixed(0)} s (${range}, n=${values.length})`;
  }
}

async function readApi(path) {
  const { stdout } = await execFileAsync("gh", ["api", path], { maxBuffer: 1 << 28 });
  return JSON.parse(stdout);
}

function secondsBetween(start, end) {
  return (Date.parse(end) - Date.parse(start)) / 1000;
}

async function readRuns({ runs, branch, since }) {
  const query = new URLSearchParams({ status: "success", per_page: String(RUNS_PER_PAGE) });
  if (branch !== undefined) {
    query.set("branch", branch);
  }

  if (since !== undefined) {
    query.set("created", `>=${since}`);
  }

  const pageCount = Math.ceil(runs / RUNS_PER_PAGE);
  const pages = await Promise.all(
    Array.from({ length: pageCount }, (_, index) =>
      readApi(`repos/{owner}/{repo}/actions/runs?${query.toString()}&page=${String(index + 1)}`),
    ),
  );
  return pages
    .flatMap((page) => page.workflow_runs)
    .slice(0, runs)
    .filter((run) => WORKFLOWS.has(run.name));
}

async function readJobs(runs) {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < runs.length) {
      const run = runs[next++];
      const page = await readApi(
        `repos/{owner}/{repo}/actions/runs/${String(run.id)}/jobs?per_page=100`,
      );
      const jobs = page.jobs.filter((job) => job.conclusion === "success");
      if (jobs.length > 0) {
        results.push({ run, jobs });
      }
    }
  };

  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, worker));
  return results;
}

function collect(results) {
  const samples = {
    wall: new Samples(),
    runner: new Samples(),
    last: new Samples(),
    job: new Samples(),
    step: new Samples(),
  };

  for (const { run, jobs } of results) {
    const key = `${run.name} ${run.event}`;
    const started = jobs.map((job) => job.created_at).sort()[0];
    const last = jobs.toSorted((a, b) => (a.completed_at < b.completed_at ? 1 : -1))[0];
    samples.wall.add(key, secondsBetween(started, last.completed_at));
    samples.last.add(`${run.name} / ${last.name}`, 1);
    let runnerSeconds = 0;
    for (const job of jobs) {
      const jobKey = `${run.name} / ${job.name}`;
      const seconds = secondsBetween(job.started_at, job.completed_at);
      runnerSeconds += seconds;
      samples.job.add(jobKey, seconds);
      for (const step of job.steps) {
        samples.step.add(
          `${jobKey}|${step.name}`,
          secondsBetween(step.started_at, step.completed_at),
        );
      }
    }

    samples.runner.add(key, runnerSeconds);
  }

  return samples;
}

function report(samples) {
  const lines = [];
  for (const key of samples.wall.keys()) {
    lines.push(`${key}: wall ${samples.wall.describe(key)}`);
    lines.push(`${key}: runner time ${samples.runner.describe(key)}`);
  }

  lines.push("", "Last job to finish:");
  for (const key of samples.last.keys()) {
    lines.push(`  ${key}: ${String(samples.last.count(key))} runs`);
  }

  lines.push("", `Jobs, slowest first, with each step of ${String(MIN_STEP_SECONDS)} s or more:`);
  const jobs = samples.job.keys().sort((a, b) => samples.job.median(b) - samples.job.median(a));
  for (const job of jobs) {
    lines.push(`  ${job}: ${samples.job.describe(job)}`);
    for (const step of samples.step.keys()) {
      if (step.startsWith(`${job}|`) && samples.step.median(step) >= MIN_STEP_SECONDS) {
        lines.push(`    ${step.slice(job.length + 1)}: ${samples.step.describe(step)}`);
      }
    }
  }

  return lines.join("\n");
}

const { values: options } = parseArgs({
  options: {
    runs: { type: "string", default: "100" },
    branch: { type: "string" },
    since: { type: "string" },
  },
});
const runs = await readRuns({ ...options, runs: Number(options.runs) });
const results = await readJobs(runs);
if (results.length === 0) {
  process.stderr.write("No successful CI or Lint run matches.\n");
  process.exitCode = 1;
} else {
  process.stdout.write(`${report(collect(results))}\n`);
}
