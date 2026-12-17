import { createStudy } from "./serve.mjs";

const args = process.argv.slice(2),
  options = {};
if (args.includes("--help")) {
  process.stdout.write(
    "node scripts/tui-study/cli.mjs [--port 0] [--artifacts DIR] [--candidate trusted.mjs] [--claude-bin PATH]\nPOST /start {kind:pi|claude|candidate}; GET /screen,/recording,/events?id=ID; POST /input {text}, /resize {columns,rows}, /wait {text,timeoutMs}, /notes {renderer}, /stop?id=ID. Candidate runs trusted code with a disposable HOME, not an OS sandbox. Claude requires macOS isolation.\n",
  );
} else {
  const names = {
    "--port": "port",
    "--artifacts": "artifacts",
    "--candidate": "candidate",
    "--claude-bin": "claudeBin",
  };
  for (let i = 0; i < args.length; i += 2) {
    if (!names[args[i]] || !args[i + 1]) {
      throw new Error("Unknown or incomplete option; use --help");
    }

    options[names[args[i]]] = args[i + 1];
  }

  if (options.port !== undefined) {
    options.port = Number(options.port);
  }

  const study = await createStudy(options);
  process.stdout.write(JSON.stringify({ url: study.url, artifacts: study.artifacts }) + "\n");
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      void study.close().then(
        () => process.exit(0),
        (error) => {
          process.stderr.write(error.message + "\n");
          process.exit(1);
        },
      );
    });
  }
}
