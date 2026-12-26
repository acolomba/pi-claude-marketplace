// Stands for a command that reads an option's value from the extension's own
// store, here the file in the first argument, and prints it.
import { readFileSync } from "node:fs";

process.stdout.write(readFileSync(process.argv[2], "utf8"));
