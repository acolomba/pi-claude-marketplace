#!/usr/bin/env python3
"""Run one command with its stdio attached to a real pseudoterminal."""

from __future__ import annotations

import os
import json
import pty
import select
import signal
import struct
import sys
import termios
import fcntl
from collections.abc import Sequence


READY_PREFIX = "PI_TUI_PTY_READY"
DEFAULT_ROWS = 40
DEFAULT_COLUMNS = 120
USAGE = "usage: pi-tui-pty.py [--columns N] [--rows N] -- command [argument ...]"


def parse_arguments(arguments: Sequence[str]) -> tuple[int, int, list[str]]:
    """Return the terminal size and the command to run."""
    columns = DEFAULT_COLUMNS
    rows = DEFAULT_ROWS
    rest = list(arguments)
    while len(rest) >= 2 and rest[0] in ("--columns", "--rows"):
        if not rest[1].isdecimal() or not (2 if rest[0] == "--columns" else 1) <= int(rest[1]) <= 500:
            raise ValueError(USAGE)
        if rest[0] == "--columns":
            columns = int(rest[1])
        else:
            rows = int(rest[1])
        rest = rest[2:]
    if len(rest) < 2 or rest[0] != "--":
        raise ValueError(USAGE)
    return columns, rows, rest[1:]


def set_terminal_size(file_descriptor: int, columns: int, rows: int) -> None:
    size = struct.pack("HHHH", rows, columns, 0, 0)
    fcntl.ioctl(file_descriptor, termios.TIOCSWINSZ, size)


def relay(master: int, child: int) -> int:
    stdin_open = True
    pending = b""
    pty_input = b""
    os.set_blocking(master, False)
    while True:
        if not pty_input and b"\n" in pending:
            line, pending = pending.split(b"\n", 1)
            request = json.loads(line)
            if request["type"] == "input":
                pty_input = request["text"].encode()
            elif request["type"] == "resize":
                columns, rows = request["columns"], request["rows"]
                if not all(type(n) is int and 1 <= n <= 500 for n in (columns, rows)) or columns < 2:
                    raise ValueError("invalid terminal size")
                set_terminal_size(master, columns, rows)
                os.kill(child, signal.SIGWINCH)
                os.write(sys.stderr.fileno(), f"PI_TUI_PTY_RESIZED {columns} {rows}\n".encode())
            else:
                raise ValueError("unknown PTY request")
            continue

        readable = [master]
        if stdin_open:
            readable.append(sys.stdin.fileno())
        ready, writable, _ = select.select(readable, [master] if pty_input else [], [], 0.1)

        if master in ready:
            try:
                output = os.read(master, 65_536)
            except BlockingIOError:
                continue
            except OSError:
                output = b""
            if output:
                os.write(sys.stdout.fileno(), output)
            else:
                break

        if stdin_open and sys.stdin.fileno() in ready:
            input_bytes = os.read(sys.stdin.fileno(), 65_536)
            if input_bytes:
                pending += input_bytes
            else:
                stdin_open = False
                pending = b""
                pty_input = b""
                os.kill(child, signal.SIGTERM)

        if master in writable and pty_input:
            try:
                written = os.write(master, pty_input)
                pty_input = pty_input[written:]
            except BlockingIOError:
                pass

        completed, status = os.waitpid(child, os.WNOHANG)
        if completed == child:
            while True:
                try:
                    output = os.read(master, 65_536)
                except OSError:
                    break
                if not output:
                    break
                os.write(sys.stdout.fileno(), output)
            return os.waitstatus_to_exitcode(status)

    _, status = os.waitpid(child, 0)
    return os.waitstatus_to_exitcode(status)


def main(arguments: Sequence[str]) -> int:
    columns, rows, command = parse_arguments(arguments)
    master, slave = pty.openpty()
    try:
        if not os.isatty(slave):
            raise RuntimeError("the allocated PTY slave is not interactive")
        set_terminal_size(slave, columns, rows)
        child = os.fork()
        if child == 0:
            os.close(master)
            os.dup2(slave, sys.stdin.fileno())
            os.dup2(slave, sys.stdout.fileno())
            os.dup2(slave, sys.stderr.fileno())
            if slave > sys.stderr.fileno():
                os.close(slave)
            os.execvp(command[0], command)

        os.close(slave)
        slave = -1
        os.write(sys.stderr.fileno(), f"{READY_PREFIX} child={child} isatty=true\n".encode())
        return relay(master, child)
    finally:
        os.close(master)
        if slave >= 0:
            os.close(slave)


if __name__ == "__main__":
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    raise SystemExit(main(sys.argv[1:]))
