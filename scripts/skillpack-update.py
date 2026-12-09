#!/usr/bin/env python3
"""Opt-in updates for a symlinked skillpack checkout; Python standard library only.

session checks at most hourly and updates only in auto mode. hook is a fast,
fail-open SessionStart entry point (always exits 0) that checks/updates in auto
mode within a short wall-clock budget and prints a single status line. check
--force is read-only apart from Git fetch/cache. update is an explicitly
requested update. Non-hook commands print one JSON result; failures exit 1,
normal skips exit 0. Preferences and cache live in this installation's Git
metadata, never the repo.
"""

import argparse
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import time

IS_WINDOWS = os.name == "nt"
if IS_WINDOWS:
    import msvcrt
else:
    import fcntl


ROOT = Path(__file__).resolve().parent.parent
HOUR = 3600


class UpdateError(Exception):
    pass


def run(args, timeout=15, check=True, deadline=None):
    if deadline is not None:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise UpdateError(f"{args[0]} timed out; update status is unknown")
        timeout = min(timeout, remaining)
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GCM_INTERACTIVE="never")
    env.setdefault("GIT_SSH_COMMAND", "ssh -o BatchMode=yes -o ConnectTimeout=10")
    popen_kwargs = (
        {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP}
        if IS_WINDOWS
        else {"start_new_session": True}
    )
    with subprocess.Popen(args, cwd=ROOT, env=env, stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          text=True, encoding="utf-8", errors="replace",
                          **popen_kwargs) as proc:
        try:
            stdout, _ = proc.communicate(timeout=timeout)
        except BaseException as error:
            # Cancellation must reap the detached command before releasing our
            # installation lock, just like a timeout.
            try:
                if IS_WINDOWS:
                    proc.kill()
                else:
                    os.killpg(proc.pid, signal.SIGKILL)
            except (ProcessLookupError, OSError):
                pass
            proc.communicate()
            if isinstance(error, subprocess.TimeoutExpired):
                raise UpdateError(f"{args[0]} timed out; update status is unknown") from None
            raise
    if check and proc.returncode:
        # Git diagnostics may contain credential-bearing remote URLs.
        raise UpdateError(f"{args[0]} {args[1]} failed (exit {proc.returncode}); check Git access and connectivity")
    return stdout.strip(), proc.returncode


def git(*args, **kwargs):
    return run(["git", *args], **kwargs)[0]


def result(status, **fields):
    return {"status": status, **fields}


def save(path, state):
    fd, tmp_name = tempfile.mkstemp(dir=path.parent)
    temporary = Path(tmp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as out:
            json.dump(state, out, indent=2)
            out.write("\n")
            out.flush()
            os.fsync(out.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def read_state(path):
    state = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if not isinstance(state, dict) or state.get("mode", "ask") not in ("ask", "auto", "off"):
        raise UpdateError(f"Invalid update preferences: {path}")
    for key in ("snooze_until", "snooze_count"):
        value = state.get(key, 0)
        if type(value) not in (int, float) or value < 0:
            raise UpdateError(f"Invalid {key} in {path}")
    if not isinstance(state.get("cache", {}), dict) or not isinstance(state.get("pending", {}), dict):
        raise UpdateError(f"Invalid update state: {path}")
    return state


def submodule_revisions(deadline=None):
    # NUL fields preserve spaces/newlines in paths; the initial NUL also keeps
    # run()'s whitespace trimming from changing a leading-space path.
    fields = git("submodule", "foreach", "--quiet", "--recursive",
                 'printf "\\0%s\\0%s\\0%s" "$displaypath" "$(git rev-parse HEAD)" "$sha1"',
                 deadline=deadline).split("\0")[1:]
    return {fields[i]: (fields[i + 1], fields[i + 2]) for i in range(0, len(fields), 3)}


def checkout_problem(previous_submodules=None, deadline=None):
    recovering = previous_submodules is not None
    if recovering and not isinstance(previous_submodules, dict):
        raise UpdateError("Invalid saved submodule revisions; preserve local work before manual recovery")
    ignore = "all" if recovering else "none"
    if (git("status", "--porcelain", "--untracked-files=all", f"--ignore-submodules={ignore}", deadline=deadline)
            or git("diff", "--cached", "--name-only", "--ignore-submodules=none", deadline=deadline)):
        return "Local changes or submodule changes exist; commit or move them before updating."
    modules = submodule_revisions(deadline=deadline)
    for module, (head, pin) in modules.items():
        # After a failed pin bump, the old clean checkout is our unfinished
        # work. Any other commit or new working/index changes still belong to
        # the user. Check nested modules independently, including staged pins.
        previous = previous_submodules.get(module) if recovering else None
        if head not in (pin, previous):
            return "Submodule commits differ from the pinned revisions; preserve local work before updating."
        if (git("-C", module, "status", "--porcelain", "--untracked-files=all", "--ignore-submodules=all", deadline=deadline)
                or git("-C", module, "diff", "--cached", "--name-only", "--ignore-submodules=none", deadline=deadline)):
            return "Local changes exist inside a submodule; preserve them before updating."
    # submodule update cannot forward checkout's --no-overwrite-ignore flag.
    # Refuse ignored local files there rather than risk replacing them at a new pin.
    if git("submodule", "foreach", "--quiet", "--recursive",
           "git ls-files --others --ignored --exclude-standard --directory", deadline=deadline):
        return "Ignored files exist in a submodule; move them before updating to preserve local work."
    for directory in [".", *modules]:
        for marker in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply", "BISECT_LOG"):
            if (ROOT / directory / git("-C", directory, "rev-parse", "--git-path", marker, deadline=deadline)).exists():
                return "A Git operation is in progress in the checkout or a submodule; finish it before updating."
    return None


def check(state, force=False, deadline=None):
    if not force and state.get("mode") == "off":
        return result("DISABLED")
    if not force and time.time() < state.get("snooze_until", 0):
        return result("SNOOZED", until=state["snooze_until"])
    branch = git("symbolic-ref", "--quiet", "--short", "HEAD", check=False, deadline=deadline)
    if not branch:
        return result("BLOCKED", reason="Detached HEAD; use a regular clone on origin's default branch.")
    problem = checkout_problem(deadline=deadline)
    if problem:
        return result("BLOCKED", reason=problem)
    head = git("rev-parse", "HEAD", deadline=deadline)
    remote = git("remote", "get-url", "origin", deadline=deadline)
    identity = [head, branch, remote]
    cache = state.get("cache", {})
    if (not force and cache.get("identity") == identity
            and 0 <= time.time() - cache.get("at", 0) < HOUR):
        return cache["result"]

    try:
        advertised = git("ls-remote", "--symref", "origin", "HEAD", deadline=deadline)
        match = re.search(r"^ref: refs/heads/(.+)\s+HEAD$", advertised, re.MULTILINE)
        if not match:
            raise UpdateError("Cannot resolve origin's default branch; update status is unknown")
        default = match.group(1)
        if branch != default:
            outcome = result("BLOCKED", reason=f"On {branch}; updates only run on origin's default branch ({default}).")
        else:
            ref = f"refs/remotes/origin/{default}"
            git("fetch", "--no-tags", "--recurse-submodules=no", "origin",
                f"+refs/heads/{default}:{ref}", timeout=30, deadline=deadline)
            target = git("rev-parse", ref, deadline=deadline)
            if head == target:
                outcome = result("UP_TO_DATE", current=head)
            elif run(["git", "merge-base", "--is-ancestor", head, target], check=False, deadline=deadline)[1] == 0:
                outcome = result("UPDATE_AVAILABLE", current=head, latest=target,
                                 commits=int(git("rev-list", "--count", f"{head}..{target}", deadline=deadline)))
            else:
                outcome = result("BLOCKED", reason="Local commits are ahead of or diverged from origin; automatic updates require a fast-forward.")
    except UpdateError as error:
        # Back off after offline/auth failures too; never turn them into a
        # cached "up to date". Explicit checks and updates can retry immediately.
        outcome = result("ERROR", reason=str(error))
    state["cache"] = {"at": time.time(), "identity": identity, "result": outcome}
    return outcome


def finish_update(state, path, deadline=None):
    pending = state["pending"]
    try:
        git("submodule", "sync", "--recursive", deadline=deadline)
        git("submodule", "update", "--init", "--recursive", "--checkout", timeout=60, deadline=deadline)
        link_cmd = (
            [sys.executable, str(ROOT / "scripts/wstack-setup.py"), "link"]
            if IS_WINDOWS
            else ["bash", str(ROOT / "scripts/link-skills.sh")]
        )
        linked, code = run(link_cmd, timeout=30, check=False, deadline=deadline)
        if code not in (0, 3):
            raise UpdateError("Skill relinking or managed-reference refresh failed; run scripts/link-skills.sh for diagnostics")
    except (UpdateError, OSError) as error:
        return result("UPDATE_INCOMPLETE", **pending, reason=str(error),
                      recovery="The checkout advanced but setup did not finish. Resolve submodule/access issues, then rerun update. No rollback was performed.")
    state.pop("pending")
    state["cache"] = {
        "at": time.time(),
        "identity": [pending["latest"], pending["branch"], git("remote", "get-url", "origin", deadline=deadline)],
        "result": result("UP_TO_DATE", current=pending["latest"]),
    }
    state["snooze_until"] = 0
    state["snooze_count"] = 0
    save(path, state)
    warnings = (["Unresolved effective skill-name collisions remain. Run wstack setup/doctor and explicit cutover; the update preserved foreign registrations.", linked.splitlines()[-1] if linked else "COLLISIONS"]
                if code == 3 else [])
    return result("UPDATED", **pending, **({"warnings": warnings, "wiring_status": "COLLISIONS"} if warnings else {}))


def update(state, path, deadline=None, checked=None):
    pending = state.get("pending")
    if pending:
        # Do not erase work done after a partially completed installation.
        head = git("rev-parse", "HEAD", deadline=deadline)
        previous = pending.get("submodules") if head == pending["latest"] else None
        problem = checkout_problem(previous, deadline=deadline)
        if (head not in (pending["previous"], pending["latest"]) or problem
                or git("symbolic-ref", "--quiet", "--short", "HEAD", check=False, deadline=deadline) != pending["branch"]):
            return result("UPDATE_INCOMPLETE", **pending,
                          reason=problem or "HEAD or branch changed after the incomplete update.",
                          recovery="Finish the pinned submodule update (git submodule update --init --recursive) after preserving local work, then rerun update.")
        if head == pending["latest"]:
            return finish_update(state, path, deadline=deadline)
        # Interrupted after saving intent, before Git advanced: recheck origin
        # and restart normally instead of trapping every subsequent retry.
        state.pop("pending")
        save(path, state)

    if checked is not None:
        outcome = checked
    else:
        outcome = check(state, force=True, deadline=deadline)
        save(path, state)
    if outcome["status"] != "UPDATE_AVAILABLE":
        return outcome
    # Recheck after network I/O, immediately before moving the branch.
    problem = checkout_problem(deadline=deadline)
    identity = state["cache"]["identity"]
    if (problem or git("rev-parse", "HEAD", deadline=deadline) != outcome["current"]
            or git("symbolic-ref", "--quiet", "--short", "HEAD", check=False, deadline=deadline) != identity[1]
            or git("remote", "get-url", "origin", deadline=deadline) != identity[2]):
        return result("BLOCKED", reason=problem or "Checkout changed during the update; retry.")
    state["pending"] = {"previous": outcome["current"], "latest": outcome["latest"], "branch": identity[1],
                        "submodules": {module: revisions[0] for module, revisions in submodule_revisions(deadline=deadline).items()}}
    save(path, state)
    try:
        # Run our linker explicitly after pinned submodules are ready. Skip the
        # post-merge hook here, and never let merge.autostash hide local work.
        git("-c", "core.hooksPath=/dev/null", "merge", "--ff-only", "--no-autostash",
            "--no-overwrite-ignore", "--no-edit", outcome["latest"], deadline=deadline)
    except UpdateError as error:
        try:
            if git("rev-parse", "HEAD", deadline=deadline) == outcome["current"]:
                state.pop("pending")
                save(path, state)
        except UpdateError:
            pass
        return result("UPDATE_INCOMPLETE", previous=outcome["current"],
                      latest=outcome["latest"], reason=str(error),
                      recovery="Resolve Git access/lock issues or move conflicting ignored files, then rerun update. Preserve local work.")
    return finish_update(state, path, deadline=deadline)


def sanitize_line(text, limit=200):
    return re.sub(r"[\x00-\x1f\x7f]+", " ", str(text)).strip()[:limit]


def format_hook_line(outcome):
    status = outcome.get("status")
    if status == "UPDATED":
        suffix = " (collisions)" if outcome.get("wiring_status") == "COLLISIONS" else ""
        return f"wstack-update: updated {outcome['previous'][:7]} -> {outcome['latest'][:7]}{suffix}"
    if status == "UP_TO_DATE":
        return f"wstack-update: checked ({outcome['current'][:7]})"
    if status == "DISABLED":
        return "wstack-update: disabled"
    if status == "SNOOZED":
        return "wstack-update: snoozed"
    if status == "BUSY":
        return "wstack-update: busy"
    reason = sanitize_line(outcome.get("reason") or status or "unknown")
    return f"wstack-update: skipped ({reason})"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("session", help="Cached check; auto-update only with saved consent")
    hook = commands.add_parser("hook", help="Fast, fail-open SessionStart hook for auto-updates")
    hook.add_argument("--timeout", type=float, default=5.0, help="Wall-clock budget in seconds")
    checker = commands.add_parser("check", help="Check without installing")
    checker.add_argument("--force", action="store_true", help="Bypass cache, snooze, and disabled checks")
    commands.add_parser("update", help="Update now, without changing the saved preference")
    config = commands.add_parser("config", help="Read or set this installation's preference")
    config.add_argument("mode", nargs="?", choices=("ask", "auto", "off"))
    commands.add_parser("snooze", help="Remind later: 24h, then 48h, then 7 days")
    args = parser.parse_args()
    hook_budget = max(args.timeout, 0.2) if args.command == "hook" else None
    deadline = time.monotonic() + hook_budget if hook_budget is not None else None

    # Never update the user's working repo or a development worktree. Resolve
    # the installation from this script, including when reached through a link.
    if not (ROOT / ".git").is_dir():
        if args.command == "hook":
            return result("HOOK", line="")
        return result("SKIPPED", reason="Updates require a regular skillpack Git clone; linked worktrees and copied skills are skipped.")
    if Path(git("rev-parse", "--show-toplevel", deadline=deadline)).resolve() != ROOT:
        raise UpdateError("Cannot identify the skillpack installation")
    directory = ROOT / ".git" / "skillpack-update"
    directory.mkdir(exist_ok=True)
    path = directory / "state.json"
    with (directory / "lock").open("a") as lock:
        if IS_WINDOWS:
            try:
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                if args.command == "hook":
                    return result("HOOK", line="wstack-update: busy")
                return result("BUSY", reason="Another skillpack update check is running.")
        else:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                if args.command == "hook":
                    return result("HOOK", line="wstack-update: busy")
                return result("BUSY", reason="Another skillpack update check is running.")
        try:
            state = read_state(path)
            if args.command == "hook":
                mode = state.get("mode", "ask")
                if mode == "ask":
                    return result("HOOK", line="")
                if mode == "off":
                    return result("HOOK", line="wstack-update: disabled")
                if time.time() < state.get("snooze_until", 0):
                    return result("HOOK", line="wstack-update: snoozed")
                if state.get("pending"):
                    outcome = update(state, path, deadline=deadline)
                else:
                    prior_cache_at = state.get("cache", {}).get("at")
                    # Reserve completion time for merge + relink inside the single hook budget.
                    check_deadline = deadline - min(1.5, hook_budget * 0.3)
                    outcome = check(state, force=False, deadline=check_deadline)
                    save(path, state)
                    if outcome["status"] == "UPDATE_AVAILABLE":
                        fresh = state.get("cache", {}).get("at") != prior_cache_at
                        outcome = update(state, path, deadline=deadline, checked=outcome if fresh else None)
                return result("HOOK", line=format_hook_line(outcome))
            if args.command == "config":
                if args.mode:
                    state["mode"] = args.mode
                    state.pop("cache", None)
                    state["snooze_until"] = 0
                    state["snooze_count"] = 0
                    save(path, state)
                return result("CONFIG", mode=state.get("mode", "ask"), state_file=str(path))
            if args.command == "snooze":
                count = min(int(state.get("snooze_count", 0)), 2)
                hours = (24, 48, 168)[count]
                state.update(snooze_count=count + 1, snooze_until=time.time() + hours * HOUR)
                save(path, state)
                return result("SNOOZED", hours=hours, until=state["snooze_until"])
            if args.command == "update":
                return update(state, path)
            if (state.get("pending") and args.command == "session" and state.get("mode") == "auto"
                    and time.time() >= state.get("snooze_until", 0)):
                return update(state, path)
            outcome = check(state, force=getattr(args, "force", False))
            save(path, state)
            if state.get("pending") and outcome["status"] not in ("DISABLED", "SNOOZED"):
                return result("UPDATE_INCOMPLETE", **state["pending"], recovery="Run update to finish the previous installation.")
            if args.command == "session" and outcome["status"] == "UPDATE_AVAILABLE" and state.get("mode") == "auto":
                return update(state, path)
            return {**outcome, "mode": state.get("mode", "ask")}
        finally:
            if IS_WINDOWS:
                lock.seek(0)
                try:
                    msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)
                except OSError:
                    pass


def interrupted(signum, _frame):
    raise UpdateError(f"Update interrupted by signal {signum}; rerun update to check or finish installation")


if __name__ == "__main__":
    is_hook = len(sys.argv) > 1 and sys.argv[1] == "hook"
    for sig_name in ("SIGTERM", "SIGINT", "SIGHUP"):
        interruption = getattr(signal, sig_name, None)
        if interruption is not None:
            signal.signal(interruption, interrupted)
    try:
        output = main()
    except (UpdateError, OSError, ValueError, KeyError, TypeError) as error:
        if is_hook:
            print(f"wstack-update: skipped ({sanitize_line(str(error))})")
            raise SystemExit(0)
        output = result("ERROR", reason=str(error))
    if is_hook:
        if output.get("line"):
            print(output["line"])
        raise SystemExit(0)
    print(json.dumps(output))
    raise SystemExit(1 if output["status"] in ("ERROR", "UPDATE_INCOMPLETE") else 0)
