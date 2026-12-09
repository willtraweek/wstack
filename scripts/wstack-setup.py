#!/usr/bin/env python3
"""Set up, inspect and roll back wstack wiring (Python 3.9+, no dependencies).

Use a durable regular clone on origin's default branch for global registration.
Isolate HOME, or pair SKILLPACK_TARGETS with WSTACK_HOME for state-writing commands.
Ordinary linking exits 3 for foreign collisions, 1 for broken owned dependencies.
Cutover requires explicit --replace paths; backups are retained indefinitely.
retire-gstack plans by default; --apply requires an already healthy setup.
Before retirement, doctor reports evidenced legacy shadowing as information.
After retirement, any returning legacy registration or hook fails doctor.
"""
import argparse
from contextlib import ExitStack, contextmanager
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import plistlib
import re
import shlex
import shutil
import stat
import subprocess
import sys
import tempfile
import uuid
from urllib.parse import unquote, urlsplit

IS_WINDOWS = os.name == "nt"
if IS_WINDOWS:
    import _winapi
    import msvcrt
else:
    import fcntl
    import pwd

# Importing the existing updater's validator must not dirty the install clone.
sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
BEGIN = b"<!-- wstack:begin -->\n"
END = b"<!-- wstack:end -->\n"
HOOK_MARKER = "# skillpack: relink skills after pull"


class InstallError(Exception):
    pass


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def git(root, *args, optional=False):
    p = subprocess.run(["git", "-C", str(root), *args], text=True, capture_output=True)
    if p.returncode and not optional:
        raise InstallError(f"git {args[0]} failed in {root} (exit {p.returncode})")
    return p.stdout.strip() if p.returncode == 0 else ""


def absolute(path):
    # Do not resolve the last component: it can be a registration symlink.
    return Path(os.path.abspath(os.path.expanduser(str(path))))


def real_home():
    if IS_WINDOWS:
        return Path(os.environ.get("USERPROFILE") or Path.home()).resolve()
    return Path(pwd.getpwuid(os.getuid()).pw_dir).resolve()


def home():
    env_home = os.environ.get("HOME")
    if env_home:
        return absolute(env_home)
    return absolute(str(real_home()))


def state_root():
    return absolute(os.environ.get("WSTACK_HOME", str(home() / ".wstack")))


def isolated_home():
    return home().resolve() != real_home()


def is_link(path):
    p = Path(path)
    if p.is_symlink():
        return True
    if IS_WINDOWS and os.path.lexists(p):
        try:
            return bool(os.lstat(p).st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)
        except OSError:
            return False
    return False


def read_link(path):
    target = os.readlink(path)
    if IS_WINDOWS and target.startswith("\\\\?\\"):
        target = target[4:]
    return target


def create_link(link_path, target):
    link_path = Path(link_path)
    target_str = str(target)
    if not IS_WINDOWS:
        link_path.symlink_to(target_str)
        return
    is_dir = os.path.isdir(target_str)
    try:
        os.symlink(target_str, link_path, target_is_directory=is_dir)
    except OSError as error:
        if getattr(error, "winerror", None) == 1314 and is_dir:
            _winapi.CreateJunction(target_str, str(link_path))
        else:
            raise


def remove_link(path):
    p = Path(path)
    if not os.path.lexists(p):
        return
    if IS_WINDOWS and p.is_dir():
        os.rmdir(p)
    else:
        p.unlink(missing_ok=True)


def isolated():
    return bool(os.environ.get("SKILLPACK_TARGETS")) or isolated_home()


def targets():
    if os.environ.get("SKILLPACK_TARGETS"):
        return list(dict.fromkeys(absolute(p) for p in shlex.split(os.environ["SKILLPACK_TARGETS"])))
    paths = [home() / ".claude/skills", home() / ".codex/skills"]
    if (home() / ".gemini/antigravity-cli").is_dir():
        paths.append(home() / ".gemini/antigravity-cli/skills")
    return paths


def hermes_external_roots():
    path = home() / ".hermes/config.yaml"
    if not path.is_file():
        return []
    # The installed Hermes config uses a literal list here. Do not execute YAML
    # tags or guess at anchors/templating; unsupported forms fail visibly.
    match = re.search(r"^skills:[ \t]*\n((?:[ \t]+.*\n|\n)*)", path.read_text() + "\n", re.MULTILINE)
    if not match:
        return []
    field = re.search(r"^  external_dirs:[ \t]*([^\n]*)\n((?:    .*\n|\n)*)", match[1], re.MULTILINE)
    if not field:
        return []
    inline = field[1].split(" #", 1)[0].strip()
    if inline:
        try:
            paths = json.loads(inline)
        except ValueError:
            raise InstallError(f"Unsupported Hermes external_dirs syntax in {path}; use a literal block list or JSON array") from None
        if not isinstance(paths, list) or not all(isinstance(p, str) for p in paths):
            raise InstallError(f"Invalid Hermes external_dirs in {path}")
    else:
        paths = []
        for line in field[2].splitlines():
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            if not line.startswith("    - "):
                raise InstallError(f"Unsupported Hermes external_dirs entry in {path}")
            value = line[6:].strip()
            if value.startswith('"'):
                value = json.loads(value)
            elif value.startswith("'") and value.endswith("'"):
                value = value[1:-1].replace("''", "'")
            else:
                value = value.split(" #", 1)[0].rstrip()
            if not isinstance(value, str) or not value.startswith(("/", "~/")):
                raise InstallError(f"Hermes external_dirs must contain literal absolute paths in {path}")
            paths.append(value)
    if any(not p.startswith(("/", "~/")) for p in paths):
        raise InstallError(f"Hermes external_dirs must contain literal absolute paths in {path}")
    return [absolute(p) for p in paths]


def instruction_providers(previous=None, enabled=()):
    previous = load_install() if previous is None else previous
    providers = previous.get("instruction_providers", [])
    if not isinstance(providers, list) or any(p not in ("claude", "codex", "grok", "hermes") for p in providers):
        raise InstallError("Invalid instruction_providers in install.json; preserve and repair it")
    return list(dict.fromkeys(["claude", "codex", *providers, *enabled]))


def bindings(providers=None):
    if os.environ.get("SKILLPACK_TARGETS"):
        return [{"provider": "isolated", "skill_roots": [str(p) for p in targets()], "instruction_surfaces": [], "hook_surfaces": []}]
    providers = instruction_providers() if providers is None else providers
    h = home()
    claude, codex, agents, grok = [h / p for p in (".claude/skills", ".codex/skills", ".agents/skills", ".grok/skills")]
    entries = [
        ("claude", [claude], [h / ".claude/CLAUDE.md"], [h / ".claude/settings.json"]),
        ("codex", [agents, codex], [h / ".codex/AGENTS.md"], [h / ".codex/hooks.json"]),
        ("muse", [agents, claude, codex], [], []),
    ]
    if (h / ".grok").is_dir() or "grok" in providers:
        entries.append(("grok", [grok, agents, claude], [h / ".grok/rules/wstack.md"] if "grok" in providers else [], []))
    if (h / ".gemini/antigravity-cli").is_dir():
        entries.append(("antigravity", [h / ".gemini/antigravity-cli/skills"], [], []))
    if (h / ".hermes").is_dir() or "hermes" in providers:
        entries.append(("hermes", [h / ".hermes/skills", *hermes_external_roots()], [h / ".hermes/SOUL.md"] if "hermes" in providers else [], []))
    return [{"provider": n, "skill_roots": [str(p) for p in roots],
             "instruction_surfaces": [str(p) for p in surfaces],
             "hook_surfaces": [str(p) for p in hooks]} for n, roots, surfaces, hooks in entries]


def instruction_paths(providers=None):
    return list(dict.fromkeys(Path(p) for b in bindings(providers) for p in b["instruction_surfaces"]))


def hook_paths(providers=None):
    return list(dict.fromkeys(Path(p) for b in bindings(providers) for p in b.get("hook_surfaces", [])))


def replaceable_roots():
    # Configured external source trees are read-only, even if they collide.
    # Native Grok/Hermes roots are inspected, and may be replaced only by an
    # explicit cutover selection. Ordinary relinks register no skills there.
    return targets() + ([] if os.environ.get("SKILLPACK_TARGETS") else [home() / p for p in (".agents/skills", ".grok/skills", ".hermes/skills")])


def identity(root):
    remote = git(root, "remote", "get-url", "origin", optional=True)
    if not remote:
        return None
    remote = re.sub(r"\.git/?$", "", remote.rstrip("/"))
    if "://" in remote:
        parsed = urlsplit(remote)
        if parsed.scheme == "file":
            return str(Path(unquote(parsed.path)).resolve())
        host = parsed.hostname or ""
        repository = host.lower() + (f":{parsed.port}" if parsed.port else "") + "/" + parsed.path.lstrip("/")
    else:
        match = re.match(r"(?:[^@/]+@)?([^/:]+):(.+)$", remote)
        if not match:
            return str((root / remote).resolve())
        host = match[1]
        repository = host.lower() + "/" + match[2]
    # Credentials never leave Git's own configuration, including for other forges.
    return repository.lower() if host.lower() == "github.com" else repository


def install_source():
    branch = git(ROOT, "symbolic-ref", "--quiet", "--short", "HEAD", optional=True)
    default = git(ROOT, "symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD", optional=True).removeprefix("origin/")
    if not isolated():
        if not (ROOT / ".git").is_dir():
            raise InstallError("Global registration requires a designated regular install clone; linked worktrees and copied checkouts are refused. Isolate HOME for tests, or use custom SKILLPACK_TARGETS with an explicit WSTACK_HOME for state-writing commands.")
        scratch_roots = {Path(p).resolve() for p in (tempfile.gettempdir(), "/tmp", "/var/tmp")}
        if any(ROOT == p or p in ROOT.parents for p in scratch_roots) or any(p in ROOT.parts for p in ("worktrees", ".tmp")):
            raise InstallError("Global registration from a temporary checkout is refused; use a durable install clone.")
        if not default:
            raise InstallError("Cannot resolve origin's default branch locally; run git remote set-head origin -a in the install clone.")
        if branch != default:
            raise InstallError(f"Global registration requires origin's default branch ({default}); current branch is {branch or 'detached'}.")
    pins = [line for line in git(ROOT, "ls-tree", "-r", "HEAD", optional=True).splitlines() if line.startswith("160000 ")]
    return {"path": str(ROOT), "default_branch": default or branch, "revision": git(ROOT, "rev-parse", "HEAD", optional=True), "repository": identity(ROOT), "dependency_pins": pins}


def effective_name(path, foreign=False):
    # Preserve parseable names in foreign files; validate our catalog strictly.
    text = path.read_text(encoding="utf-8", errors="replace" if foreign else "strict")
    if not text.startswith("---\n"):
        return path.parent.name
    front = text.split("---", 2)[1]
    match = re.search(r"^name:\s*([^\n]+)$", front, re.MULTILINE)
    if not match:
        return path.parent.name
    name = match[1].split(" #", 1)[0].strip().strip("\"'")
    # Catalog names are validated separately. A foreign name outside that
    # syntax cannot shadow a catalog name and must not block all registration.
    return re.sub(r"[ _]+", "-", name).lower()


def catalog():
    manifest = json.loads((ROOT / "skills/manifest.json").read_text(encoding="utf-8"))
    entries = {}
    for item in manifest["skills"]:
        name, rel = item["name"], Path(item["path"])
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", name) or rel.is_absolute() or ".." in rel.parts or rel.name != "SKILL.md":
            raise InstallError(f"Invalid manifest entry: {name}")
        skill = ROOT / "skills" / rel
        if not skill.is_file():
            raise InstallError(f"missing {name}: {skill} (submodule not initialized? run: git submodule update --init)")
        if effective_name(skill) != name or name in entries:
            raise InstallError(f"Catalog effective-name mismatch or duplicate: {name}")
        entries[name] = skill.parent
    return entries


def owned(path):
    if not is_link(path):
        return False
    source = path.resolve()
    for root in source.parents:
        if (root / "skillpack.json").is_file() and (root / "skills/manifest.json").is_file():
            if root == ROOT:
                return root / "skills" in source.parents
            return bool(identity(ROOT) and identity(root) == identity(ROOT) and root / "skills" in source.parents)
    return False


def registrations(root):
    if not root.is_dir():
        return
    # Follow registration symlinks, but never walk a Git tree or a symlink loop.
    for registration in sorted(root.iterdir()):
        if registration.name.startswith(".") or not registration.is_dir():
            continue
        seen = set()
        for base, dirs, files in os.walk(registration, followlinks=True):
            real = Path(base).resolve()
            if real in seen:
                dirs[:] = []
                continue
            seen.add(real)
            dirs[:] = [d for d in dirs if not d.startswith(".") and d != "node_modules"]
            if "SKILL.md" in files:
                yield registration, Path(base) / "SKILL.md"
                dirs[:] = []


def wiring(entries, selected=()):
    selected = set(selected)
    collisions = []
    for binding in bindings():
        for rank, root in enumerate(binding["skill_roots"]):
            for registration, skill in registrations(Path(root)):
                if registration in selected or owned(registration):
                    continue
                try:
                    name = effective_name(skill, foreign=True)
                except OSError as error:
                    print(f"WARNING unreadable foreign skill {skill}: {error}", file=sys.stderr)
                    continue
                if name in entries and skill.resolve() == (entries[name] / "SKILL.md").resolve():
                    continue
                if name in entries:
                    collisions.append({"provider": binding["provider"], "priority": rank, "name": name, "path": str(registration), "skill": str(skill)})
    changes = {p: {"kind": "absent"} for p in selected}
    blocked = {c["name"] for c in collisions}
    for target in targets():
        if target.is_dir():
            for dst in target.iterdir():
                if owned(dst) and dst.name not in entries:
                    changes[dst] = {"kind": "absent"}
        for name, src in entries.items():
            dst = target / name
            if dst not in selected and os.path.lexists(dst) and not owned(dst):
                collisions.append({"provider": "target", "name": name, "path": str(dst), "reason": "occupied registration"})
                continue
            if name in blocked and not owned(dst):
                continue
            desired = {"kind": "symlink", "target": str(src)}
            if dst in selected or fingerprint(dst) != descriptor_fingerprint(desired):
                changes[dst] = desired
    return changes, collisions


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(path):
    if not os.path.lexists(path):
        return {"kind": "absent"}
    mode = 0 if IS_WINDOWS else stat.S_IMODE(path.lstat().st_mode)
    if is_link(path):
        return {"kind": "symlink", "target": read_link(path)}
    if path.is_file():
        return {"kind": "file", "sha256": digest(path.read_bytes()), "mode": mode}
    if path.is_dir():
        return {"kind": "directory", "mode": mode, "children": {p.name: fingerprint(p) for p in sorted(path.iterdir())}}
    raise InstallError(f"Unsupported registration type: {path}")


def descriptor_fingerprint(desired):
    if desired["kind"] == "file":
        return {"kind": "file", "sha256": digest(desired["data"]), "mode": 0 if IS_WINDOWS else desired["mode"]}
    return desired


def atomic_write(path, data, mode=0o600):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(dir=path.parent)
    temporary = Path(tmp_name)
    try:
        with os.fdopen(fd, "wb") as out:
            out.write(data)
            out.flush()
            if hasattr(os, "fchmod"):
                os.fchmod(out.fileno(), mode)
            os.fsync(out.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def save(path, data):
    atomic_write(path, (json.dumps(data, indent=2) + "\n").encode())


@contextmanager
def lock(path):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | getattr(os, "O_NOFOLLOW", 0)
    fd = os.open(path, flags, 0o600)
    with os.fdopen(fd, "a") as stream:
        if IS_WINDOWS:
            msvcrt.locking(stream.fileno(), msvcrt.LK_LOCK, 1)
            try:
                yield
            finally:
                stream.seek(0)
                try:
                    msvcrt.locking(stream.fileno(), msvcrt.LK_UNLCK, 1)
                except OSError:
                    pass
        else:
            fcntl.flock(stream, fcntl.LOCK_EX)
            yield


@contextmanager
def target_locks(extra=()):
    with ExitStack() as stack:
        roots = sorted({target.resolve() for target in [*replaceable_roots(), *extra] if target.is_dir() or target in targets()})
        for target in roots:
            real = target.resolve()
            for parent in (real, *real.parents):
                if (parent / "skillpack.json").is_file() and (parent / "skills/manifest.json").is_file():
                    source = parent / "skills"
                    if real == source or source in real.parents:
                        raise InstallError(f"Registration root points into a skillpack source tree: {target}; use a separate provider registration directory")
        # Shared across install clones and WSTACK_HOME values, including aliases
        # of one provider directory. Keep lock files outside provider skill roots
        # and avoid creating ~/.wstack merely for an ordinary relink.
        if IS_WINDOWS:
            directory = Path(tempfile.gettempdir()) / f"wstack-link-locks-{os.environ.get('USERNAME', 'user')}"
            directory.mkdir(exist_ok=True)
            if not directory.is_dir() or is_link(directory):
                raise InstallError(f"Unsafe registration lock directory: {directory}; require a private directory owned by the current user")
        else:
            directory = Path("/tmp") / f"wstack-link-locks-{os.getuid()}"
            directory.mkdir(mode=0o700, exist_ok=True)
            info = directory.lstat()
            if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) & 0o077:
                raise InstallError(f"Unsafe registration lock directory: {directory}; require a private directory owned by the current user")
        for target in roots:
            stack.enter_context(lock(directory / (digest(os.fsencode(target)) + ".lock")))
        yield


def remove(path, *, restoring=False):
    if not restoring and os.path.lexists(path) and not is_link(path):
        raise InstallError(f"Registration became a real entry after planning: {path}; rerun")
    if is_link(path):
        remove_link(path)
    elif path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)


def apply(path, desired):
    if desired["kind"] == "file":
        atomic_write(path, desired["data"], desired["mode"])
    elif desired["kind"] == "absent":
        remove(path)
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        # Existing symlinks are atomically replaced. Real entries are only
        # removed by explicit cutover, after the transaction backup is durable.
        if os.path.lexists(path) and not is_link(path):
            raise InstallError(f"Registration became a real entry after planning: {path}; rerun")
        if IS_WINDOWS:
            if is_link(path):
                remove_link(path)
            create_link(path, desired["target"])
        else:
            temporary = path.parent / (".wstack-link-" + uuid.uuid4().hex)
            try:
                temporary.symlink_to(desired["target"])
                os.replace(temporary, path)
            finally:
                temporary.unlink(missing_ok=True)


def managed_block(source):
    return BEGIN + ("This machine uses wstack. At session start, read "
                    f"`{ROOT}/skills/wstack/SKILL.md`.\n"
                    f"Install revision: `{source['revision']}`.\n").encode() + END


def instruction_span(before, path):
    if before.count(b"<!-- wstack:begin -->") != before.count(b"<!-- wstack:end -->") or before.count(b"<!-- wstack:begin -->") > 1:
        raise InstallError(f"Malformed or duplicate managed instruction markers: {path}")
    if b"<!-- wstack:begin -->" in before:
        start = re.search(rb"(?m)^" + re.escape(BEGIN), before)
        end = re.search(rb"(?m)^" + re.escape(END), before)
        if not start or not end or end.start() < start.end():
            raise InstallError(f"Malformed managed instruction block: {path}")
        return start.start(), end.end()
    return None


def instruction_change(path, block):
    if is_link(path):
        raise InstallError(f"Instruction surface is a symlink; preserve it and configure the actual host surface explicitly: {path}")
    before = path.read_bytes() if path.exists() else b""
    span = instruction_span(before, path)
    if span:
        start, end = span
        # The separator inserted before a nonempty surface (and by the old
        # format even on empty surfaces) belongs to the managed block.
        start = max(0, start - 1)
        prefix = before[:start]
        after = prefix + (b"\n" if prefix and block else b"") + block + before[end:]
    else:
        after = before + (b"\n" if before and block else b"") + block
    if not block and not after:
        record = state_root() / "backups/instructions" / digest(str(path).encode()) / "record.json"
        if not path.exists() or (record.exists() and json.loads(record.read_text())["before"]["kind"] == "absent"):
            return {"kind": "absent"}
    mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o600
    return {"kind": "file", "data": after, "mode": mode}


def remember_instruction(path):
    directory = state_root() / "backups/instructions" / digest(str(path).encode())
    if (directory / "record.json").exists():
        return
    directory.mkdir(parents=True, exist_ok=True)
    before = fingerprint(path)
    if before["kind"] == "file":
        atomic_write(directory / "before", path.read_bytes(), before["mode"])
    save(directory / "record.json", {"path": str(path), "at": now(), "before": before})


def apply_instruction(path, desired, before):
    remember_instruction(path)
    if fingerprint(path) != before:
        raise InstallError(f"Instruction surface changed after planning: {path}; rerun")
    if desired["kind"] == "absent" and before["kind"] == "file":
        # Removing a surface created by setup is intentional. Retain the whole
        # generated file by moving it, rather than allowing apply() to delete
        # arbitrary real entries that appeared after planning.
        saved = state_root() / "backups/instructions" / digest(str(path).encode()) / ("removed-" + uuid.uuid4().hex)
        os.rename(path, saved)
    apply(path, desired)


def hook_command():
    script = str(ROOT / "scripts/wstack-setup.py")
    quoted = f'"{script}"' if IS_WINDOWS else shlex.quote(script)
    return f"python3 {quoted} update hook"


def managed_hook():
    return {"type": "command", "command": hook_command(), "timeout": 10}


def is_wstack_hook(hook):
    if not isinstance(hook, dict) or hook.get("type") != "command":
        return False
    command = hook.get("command")
    if not isinstance(command, str) or not command.strip():
        return False
    try:
        tokens = shlex.split(command, posix=not IS_WINDOWS)
    except ValueError:
        return False
    if IS_WINDOWS:
        tokens = [token.strip('"') for token in tokens]
    if len(tokens) != 4:
        return False
    exe = Path(tokens[0]).name.lower()
    if exe not in ("python3", "python", "python.exe", "python3.exe") or tokens[2:] != ["update", "hook"]:
        return False
    if re.search(r"[`$\n]", tokens[1]):
        return False
    script = Path(tokens[1])
    return script.is_absolute() and script.name == "wstack-setup.py" and script.parent.name == "scripts"


def parse_unique_json(raw_bytes, path):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            if key in obj:
                raise ValueError(f"duplicate key {key}")
            obj[key] = value
        return obj
    try:
        data = json.loads(raw_bytes, object_pairs_hook=unique)
    except (ValueError, TypeError, UnicodeDecodeError) as error:
        raise InstallError(f"Invalid JSON in hook file {path}: {error}") from None
    if not isinstance(data, dict):
        raise InstallError(f"Hook file root must be a JSON object: {path}")
    return data


def hook_change(path, desired_hook):
    if is_link(path):
        raise InstallError(f"Hook surface is a symlink; preserve it and configure the actual host surface explicitly: {path}")
    if os.path.lexists(path) and not path.is_file():
        raise InstallError(f"Hook surface must be a regular file: {path}")
    if not path.exists():
        if desired_hook is None:
            return {"kind": "absent"}
        data = {"hooks": {"SessionStart": [{"hooks": [desired_hook]}]}}
        return {"kind": "file", "data": (json.dumps(data, indent=2) + "\n").encode(), "mode": 0o600}
    before = path.read_bytes()
    mode = stat.S_IMODE(path.stat().st_mode)
    data = parse_unique_json(before, path)
    hooks = data.get("hooks")
    if hooks is None:
        hooks = {}
    elif not isinstance(hooks, dict):
        raise InstallError(f"hooks must be an object in {path}")
    session_start = hooks.get("SessionStart")
    if session_start is None:
        session_start = []
    elif not isinstance(session_start, list):
        raise InstallError(f"hooks.SessionStart must be an array in {path}")
    exact, stale = 0, 0
    kept_groups = []
    for group in session_start:
        if not isinstance(group, dict) or not isinstance(group.get("hooks"), list):
            raise InstallError(f"hooks.SessionStart group must contain a hooks array in {path}")
        kept = []
        for entry in group["hooks"]:
            if is_wstack_hook(entry):
                if desired_hook is not None and entry == desired_hook:
                    exact += 1
                else:
                    stale += 1
            else:
                kept.append(entry)
        if kept or not group["hooks"]:
            kept_groups.append({**group, "hooks": kept})
    if (desired_hook is not None and exact == 1 and stale == 0) or (desired_hook is None and exact == 0 and stale == 0):
        return {"kind": "file", "data": before, "mode": mode}
    if desired_hook is not None:
        kept_groups.append({"hooks": [desired_hook]})
        hooks["SessionStart"] = kept_groups
        data["hooks"] = hooks
    else:
        if kept_groups:
            hooks["SessionStart"] = kept_groups
        else:
            hooks.pop("SessionStart", None)
        if not hooks:
            data.pop("hooks", None)
        else:
            data["hooks"] = hooks
        if not data:
            record = state_root() / "backups/hooks" / digest(str(path).encode()) / "record.json"
            if record.exists() and json.loads(record.read_text())["before"]["kind"] == "absent":
                return {"kind": "absent"}
    return {"kind": "file", "data": (json.dumps(data, indent=2) + "\n").encode(), "mode": mode}


def hook_current(path, desired_hook):
    if is_link(path) or not path.is_file():
        return False
    try:
        data = parse_unique_json(path.read_bytes(), path)
        hooks = data.get("hooks")
        if not isinstance(hooks, dict):
            return False
        session_start = hooks.get("SessionStart")
        if not isinstance(session_start, list):
            return False
        exact, stale = 0, 0
        for group in session_start:
            if not isinstance(group, dict) or not isinstance(group.get("hooks"), list):
                return False
            for entry in group["hooks"]:
                if is_wstack_hook(entry):
                    if entry == desired_hook:
                        exact += 1
                    else:
                        stale += 1
        return exact == 1 and stale == 0
    except (InstallError, OSError):
        return False


def remember_hook(path):
    directory = state_root() / "backups/hooks" / digest(str(path).encode())
    if (directory / "record.json").exists():
        return
    directory.mkdir(parents=True, exist_ok=True)
    before = fingerprint(path)
    if before["kind"] == "file":
        atomic_write(directory / "before", path.read_bytes(), before["mode"])
    save(directory / "record.json", {"path": str(path), "at": now(), "before": before})


def apply_hook(path, desired, before):
    remember_hook(path)
    if fingerprint(path) != before:
        raise InstallError(f"Hook surface changed after planning: {path}; rerun")
    if desired["kind"] == "absent" and before["kind"] == "file":
        saved = state_root() / "backups/hooks" / digest(str(path).encode()) / ("removed-" + uuid.uuid4().hex)
        os.rename(path, saved)
    apply(path, desired)


def updater_state():
    path = ROOT / ".git/skillpack-update/state.json"
    if not (ROOT / ".git").is_dir():
        return
    # Reuse PR #9's validator without invoking commands or changing consent.
    spec = importlib.util.spec_from_file_location("skillpack_update", ROOT / "scripts/skillpack-update.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    try:
        module.read_state(path)
    except (ValueError, module.UpdateError) as error:
        raise InstallError(str(error)) from None


def common_dependencies():
    for rel in ("skills/wstack/SKILL.md", "skills/conventions/policy.md"):
        if not (ROOT / rel).is_file():
            raise InstallError(f"common policy dependency missing: {ROOT / rel}")


def gbrain_integration():
    path = home() / ".gbrain/config.json"
    if not path.is_file():
        return {"detected": False}
    config = json.loads(path.read_text())
    # Whitelist integration fields; never copy provider credentials/config.
    mcp = config.get("mcp", {})
    fields = {key: mcp.get(key, config.get("mcp." + key)) for key in ("skills_dir", "publish_skills")}
    return {"detected": True, "config_path": str(path), **fields, "delivery_verified": False}


def metadata(source, entries, previous=None, providers=None):
    providers = instruction_providers(previous) if providers is None else providers
    result = {**(previous or {}), "schema_version": 1, "source": source,
            "catalog": {"path": str(ROOT / "skills/manifest.json"), "sha256": digest((ROOT / "skills/manifest.json").read_bytes()), "skills": list(entries)},
            "host_bindings": bindings(providers), "targets": [str(p) for p in targets()], "instruction_providers": providers,
            "unsupported_instruction_bindings": ["muse: no verified global instruction surface", "gemini/antigravity: only directory-scoped rules verified"],
            "gbrain": gbrain_integration(), "updater_state_dir": str(ROOT / ".git/skillpack-update"), "updated_at": now()}
    if previous and {k: v for k, v in result.items() if k != "updated_at"} == {k: v for k, v in previous.items() if k != "updated_at"}:
        result["updated_at"] = previous.get("updated_at", result["updated_at"])
    return result


def initialize():
    root = state_root()
    if (root / ".git").exists():
        raise InstallError(f"WSTACK_HOME must be a state folder, not a Git repository: {root}")
    for directory in ("logs", "cache", "tmp", "projects"):
        (root / directory).mkdir(parents=True, exist_ok=True)
    for name in ("config.json", "preferences.md", "install.json"):
        if is_link(root / name):
            raise InstallError(f"State file is a symlink; preserve it and choose an ordinary WSTACK_HOME file: {root / name}")
    path = root / "config.json"
    config = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if not isinstance(config, dict) or not isinstance(config.get("model_roles", {}), dict):
        raise InstallError(f"Invalid wstack config; preserve and repair {path}")
    changed = not path.exists()
    for key, value in (("schema_version", 1), ("model_roles", {})):
        if key not in config:
            config[key] = value
            changed = True
    if changed:
        save(path, config)
    preferences = root / "preferences.md"
    if not preferences.exists():
        atomic_write(preferences, b"# Deliberate preferences\n\nRecord only deliberate overrides adopted by the user. For each entry include its\nsource (the user's instruction), scope and date. Inferred preferences remain\ninactive proposals until adopted. Model role overrides belong in config.json.\n")
    (root / "logs/setup.log").touch(exist_ok=True)


def log(message):
    with (state_root() / "logs/setup.log").open("a") as stream:
        stream.write(now() + " " + message + "\n")
        stream.flush()
        os.fsync(stream.fileno())


def load_install():
    path = state_root() / "install.json"
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise InstallError(f"Invalid installation metadata: {path}")
    return data


def validate_designation(previous, adopt=False):
    old = previous.get("source", {})
    if old.get("path") and Path(old["path"]).resolve() != ROOT:
        if not adopt or not old.get("repository") or old["repository"] != identity(ROOT):
            raise InstallError(f"Designated install clone is {old['path']}; use setup --adopt only to move this same repository's wiring deliberately.")


def setup_changes(source, entries, previous, selected=(), providers=None):
    changes, collisions = wiring(entries, selected)
    block = managed_block(source)
    for path in instruction_paths(providers):
        desired = instruction_change(path, block)
        if fingerprint(path) != descriptor_fingerprint(desired):
            changes[path] = desired
    hook = managed_hook()
    for path in hook_paths(providers):
        desired = hook_change(path, hook)
        if fingerprint(path) != descriptor_fingerprint(desired):
            changes[path] = desired
    install = metadata(source, entries, previous, providers)
    changes[state_root() / "install.json"] = {"kind": "file", "data": (json.dumps(install, indent=2) + "\n").encode(), "mode": 0o600}
    return changes, collisions


def report_collisions(collisions):
    for c in collisions:
        print(f"COLLISION {c['name']}: {c['path']} ({c['provider']}; effective skill name)", file=sys.stderr)


def within(path, roots):
    real = path.resolve()
    return any(real == root or root in real.parents for root in roots)


def retirement_roots():
    if os.environ.get("SKILLPACK_TARGETS"):
        return targets()
    return list(dict.fromkeys([*replaceable_roots(), home() / ".muse/skills"]))


def gstack_inventory(installed=None):
    """Read evidence only; a directory name never establishes ownership."""
    installed = load_install() if installed is None else installed
    roots = retirement_roots()
    external = [] if os.environ.get("SKILLPACK_TARGETS") else hermes_external_roots()
    candidates = sorted({p for root in [*roots, *external] if root.is_dir() for p in root.iterdir() if not p.name.startswith(".")})
    installs = {Path(p).resolve() for p in installed.get("gstack_retirement", {}).get("install_roots", [])}
    evidence, ambiguous, errors = {}, [], []
    for path in candidates:
        if is_link(path) or not path.is_dir():
            continue
        package = path / "package.json"
        try:
            package_name = json.loads(package.read_text(encoding="utf-8")).get("name") if package.is_file() else None
        except (ValueError, AttributeError):
            package_name = None
        # The source install and generated host copies have different layouts.
        if package_name == "gstack" and (path / "bin/gstack-session-update").is_file() and (path / "hosts/claude/hooks").is_dir():
            installs.add(path.resolve())
            evidence[path] = "install: package name plus session updater and hook tree"
    for path in candidates:
        pointer, skill = path / ".source-path", path / "SKILL.md"
        if not is_link(path) and pointer.is_file() and skill.is_file() and (path / "bin").is_dir():
            source = pointer.read_text(encoding="utf-8").strip()
            if source.startswith(("/", "~/")) and absolute(source).resolve() in installs and effective_name(skill, foreign=True) == "gstack":
                evidence[path] = "host copy: .source-path to verified install plus router and bin"
    installs.update(p.resolve() for p in evidence)
    for path in candidates:
        marker = path / ".gstack-owned"
        if is_link(path) and within(path, installs):
            evidence[path] = "symlink into verified install"
        elif not is_link(path) and marker.is_file() and not is_link(marker):
            evidence[path] = ".gstack-owned marker"
        elif path not in evidence and "gstack" in path.name.lower():
            ambiguous.append({"path": str(path), "reason": "name alone is not ownership evidence"})
    registrations_found = []
    seen = set()
    for path, reason in sorted(evidence.items()):
        if path.parent not in roots:
            # Configured external directories may be source trees. Never move them.
            errors.append(f"GStack in read-only configured external root: {path}")
            continue
        alias = (str(path.parent.resolve()), path.name)
        if alias not in seen:
            registrations_found.append({"path": str(path), "evidence": reason})
            seen.add(alias)

    settings = None if os.environ.get("SKILLPACK_TARGETS") else home() / ".claude/settings.json"
    hooks, settings_after = [], None
    if settings and os.path.lexists(settings):
        if settings.is_symlink() or not settings.is_file():
            errors.append(f"Claude settings must be a regular file: {settings}")
        else:
            def unique(pairs):
                obj = {}
                for key, value in pairs:
                    if key in obj:
                        raise ValueError(f"duplicate key {key}")
                    obj[key] = value
                return obj
            try:
                data = json.loads(settings.read_bytes(), object_pairs_hook=unique)
                groups = data.get("hooks", {})
                if not isinstance(groups, dict):
                    raise ValueError("hooks must be an object")
                for event, entries in list(groups.items()):
                    if not isinstance(entries, list):
                        raise ValueError(f"hooks.{event} must be an array")
                    kept_groups = []
                    for group in entries:
                        if not isinstance(group, dict) or not isinstance(group.get("hooks"), list):
                            raise ValueError(f"hooks.{event} group must contain a hooks array")
                        kept = []
                        for hook in group["hooks"]:
                            command = hook.get("command", "") if isinstance(hook, dict) else ""
                            tokens = shlex.split(command) if isinstance(command, str) else []
                            if tokens and tokens[0] == "exec":
                                tokens = tokens[1:]
                            executable = tokens[0] if tokens else ""
                            executable = executable.replace("${HOME}/", str(home()) + "/").replace("$HOME/", str(home()) + "/")
                            is_owned = executable.startswith(("/", "~/")) and within(absolute(executable), installs)
                            if is_owned and hook.get("type") == "command" and not any(re.search(r"[;&|<>`\n]|\$\(", t) for t in tokens):
                                hooks.append({"event": event, "command": command, "evidence": "executable under verified install"})
                            else:
                                kept.append(hook)
                                if isinstance(command, str) and ("gstack" in command.lower() or is_owned):
                                    ambiguous.append({"path": str(settings), "event": event, "reason": "hook command not safely attributable", "command": command})
                                    errors.append(f"Ambiguous GStack hook in {settings}: {event}; preserve and resolve it explicitly")
                        if kept or not group["hooks"]:
                            kept_groups.append({**group, "hooks": kept})
                    groups[event] = kept_groups
                if hooks:
                    settings_after = (json.dumps(data, indent=2) + "\n").encode()
            except (ValueError, TypeError, AttributeError) as error:
                errors.append(f"Cannot inventory Claude hooks in {settings}: {error}")

    job = {"detected": False}
    if not os.environ.get("SKILLPACK_TARGETS"):
        script = home() / ".gbrain/will-gstack-pull.sh"
        agent = home() / "Library/LaunchAgents/com.gbrain.will-gstack-pull.plist"
        disable = home() / ".gbrain/will-gstack-pull-disabled"
        job = {"detected": script.exists() or agent.exists(), "disable_file": str(disable), "disabled": disable.exists()}
        if job["detected"]:
            # Validate the observed opt-out contract; never execute the script or launchctl.
            if not script.is_file() or not re.search(r'\[\s+-e\s+"\$HOME/\.gbrain/will-gstack-pull-disabled"\s+\]\s*&&', script.read_text()):
                errors.append(f"Unverified pull-job disable guard: {script}")
            if agent.exists():
                try:
                    plist = plistlib.loads(agent.read_bytes())
                    if plist.get("Label") != "com.gbrain.will-gstack-pull" or plist.get("ProgramArguments") != [str(script)]:
                        errors.append(f"Unverified pull-job LaunchAgent: {agent}")
                except (ValueError, plistlib.InvalidFileException):
                    errors.append(f"Unreadable pull-job LaunchAgent: {agent}")
            if os.path.lexists(disable) and (disable.is_symlink() or not disable.is_file()):
                errors.append(f"Pull-job disable marker must be a regular file: {disable}")
    return {"registrations": registrations_found, "install_roots": sorted(map(str, installs)), "hooks": hooks,
            "settings": str(settings) if settings else None, "job": job, "ambiguous": ambiguous, "errors": errors}, settings_after


def doctor(source, entries):
    failures = []
    installed = load_install()
    inventory, _ = gstack_inventory(installed)
    retired = bool(installed.get("gstack_retirement"))
    gstack_paths = {r["path"] for r in inventory["registrations"]}
    _, collisions = wiring(entries)
    informational = [c for c in collisions if not retired and c["path"] in gstack_paths]
    blocking = [c for c in collisions if c not in informational]
    if retired or gstack_paths or inventory["hooks"]:
        print(f"INFO GSTACK_{'RETIRED' if retired else 'PRESENT'}: {len(gstack_paths)} registrations, {len(inventory['hooks'])} hooks", file=sys.stderr)
    for collision in informational:
        print(f"INFO GSTACK_COLLISION {collision['name']}: {collision['path']}", file=sys.stderr)
    for item in inventory["ambiguous"]:
        print(f"INFO GSTACK_AMBIGUOUS: {item['path']} ({item['reason']})", file=sys.stderr)
    if retired:
        failures.extend(f"GSTACK_REGISTRATION_REMAINING: {p}" for p in sorted(gstack_paths))
        failures.extend(f"GSTACK_HOOK_REMAINING: {h['event']} {h['command']}" for h in inventory["hooks"])
        if inventory["job"]["detected"] and not inventory["job"]["disabled"]:
            failures.append("GSTACK_PULL_JOB_ENABLED: disable file is missing")
    failures.extend(inventory["errors"])
    expected = metadata(source, entries, installed)
    for key in ("source", "catalog", "targets", "host_bindings", "instruction_providers", "updater_state_dir"):
        if installed.get(key) != expected[key]:
            failures.append(f"installation metadata is stale: {key}; rerun setup")
    for target in targets():
        for name, src in entries.items():
            dst = target / name
            if not is_link(dst) or dst.resolve() != src.resolve():
                # Only evidenced legacy shadowing is informational before retirement.
                if not retired and any(c["name"] == name for c in informational) and (not os.path.lexists(dst) or str(dst) in gstack_paths):
                    continue
                failures.append(f"owned link missing or wrong: {dst} -> {src}")
    report_collisions(blocking)
    failures.extend(f"effective-name collision: {c['name']} at {c['path']}" for c in blocking)
    for path in instruction_paths():
        try:
            data = path.read_bytes() if path.is_file() else b""
            span = instruction_span(data, path)
            current = bool(span and data[span[0]:span[1]] == managed_block(source))
        except InstallError:
            current = False
        if not current:
            failures.append(f"managed instruction reference missing or stale: {path}")
    hook = managed_hook()
    for path in hook_paths():
        if not hook_current(path, hook):
            failures.append(f"managed SessionStart hook missing or stale: {path}")
    for path in (state_root() / "config.json", state_root() / "preferences.md", state_root() / "logs/setup.log"):
        if not path.is_file():
            failures.append(f"state file missing: {path}")
    for rel in ("skills/wstack/SKILL.md", "skills/conventions/policy.md"):
        if not (ROOT / rel).is_file():
            failures.append(f"common policy dependency missing: {ROOT / rel}")
    try:
        config = json.loads((state_root() / "config.json").read_text())
        if not isinstance(config, dict) or not isinstance(config.get("model_roles"), dict) or "schema_version" not in config:
            failures.append("wstack config is invalid; preserve and repair config.json")
        updater_state()
        with tempfile.TemporaryFile(dir=state_root()):
            pass
    except (OSError, ValueError, InstallError) as error:
        failures.append(str(error))
    for failure in failures:
        print("FAIL " + failure, file=sys.stderr)
    print(f"{'DOCTOR_FAILED' if failures else 'DOCTOR_OK'}: {len(entries)} skills, {len(targets())} targets, {len(failures)} failures")
    return 1 if failures else 0


def checkpoint(changes, source, move_paths=(), operation="cutover"):
    directory = state_root() / "backups/cutovers" / (datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid.uuid4().hex[:8])
    directory.mkdir(parents=True)
    try:
        return prepare_checkpoint(directory, changes, source, move_paths, operation)
    except BaseException:
        # No target mutation starts before this complete receipt is durable.
        # An interrupted copy must not leave an unreported, unusable backup.
        shutil.rmtree(directory)
        raise


def prepare_checkpoint(directory, changes, source, move_paths, operation):
    records = []
    for index, (path, desired) in enumerate(changes.items()):
        before = fingerprint(path)
        saved = directory / str(index)
        if before["kind"] == "directory":
            shutil.copytree(path, saved, symlinks=True)
        elif before["kind"] == "file":
            shutil.copy2(path, saved)
        elif before["kind"] == "symlink":
            create_link(saved, before["target"])
        moved = str(directory / f"{index}.original") if path in move_paths or (before["kind"] in ("directory", "file") and desired["kind"] in ("absent", "symlink")) else None
        records.append({"path": str(path), "parent": str(path.parent.resolve()), "backup": str(saved), "moved": moved, "before": before, "after": descriptor_fingerprint(desired)})
        if operation == "retire-gstack":
            records[-1]["mutation"] = "pending"
    previous = load_install()
    receipt = {"schema_version": 1, "at": now(), "status": "prepared", "operation": operation, "source": source,
               "previous_install": previous, "dependency_pins": git(ROOT, "submodule", "status", "--recursive", optional=True),
               "restore_source": previous.get("source", source), "entries": records}
    save(directory / "rollback.json", receipt)
    print(f"BACKUP {directory}", flush=True)
    return directory, receipt


def rollback(directory):
    if len(Path(directory).parts) == 1:
        directory = state_root() / "backups/cutovers" / directory
    directory = absolute(directory)
    backup_root = state_root() / "backups/cutovers"
    if directory.parent.resolve() != backup_root.resolve():
        raise InstallError(f"Rollback backup must be directly under {backup_root}")
    receipt = json.loads((directory / "rollback.json").read_text())
    if receipt["status"] == "rolled_back":
        print(f"ROLLED_BACK {directory} (already restored)")
        return 0
    # Preflight changed entries before restoring anything, preserving later edits.
    for item in receipt["entries"]:
        if item["before"] == item["after"] or item.get("mutation") == "pending":
            continue  # This transaction never changed the entry; preserve later work.
        path, saved = Path(item["path"]), Path(item["backup"])
        if str(path.parent.resolve()) != item["parent"]:
            raise InstallError(f"Rollback refuses a moved registration parent: {path.parent}")
        allowed = [item["before"], item["after"]]
        if item.get("moved") and fingerprint(Path(item["moved"])) == item["before"]:
            allowed.append({"kind": "absent"})  # Interrupted after atomic move, before linking.
        if fingerprint(path) not in allowed:
            raise InstallError(f"Rollback refuses changed registration/instructions: {path}; preserve the new work before retrying. Backup retained: {directory}")
        if item["before"]["kind"] != "absent" and fingerprint(saved) != item["before"]:
            raise InstallError(f"Rollback backup is damaged: {saved}")
    for item in reversed(receipt["entries"]):
        if item["before"] == item["after"] or item.get("mutation") == "pending":
            continue
        path, before, saved = Path(item["path"]), item["before"], Path(item["backup"])
        if fingerprint(path) == before:
            continue
        if before["kind"] == "file" and path.is_file() and not is_link(path):
            if item.get("moved") and fingerprint(Path(item["moved"])) == before:
                os.replace(item["moved"], path)
            else:
                atomic_write(path, saved.read_bytes(), before["mode"])
            continue
        remove(path, restoring=True)
        if item.get("moved") and fingerprint(Path(item["moved"])) == before:
            os.rename(item["moved"], path)
        elif before["kind"] == "file":
            atomic_write(path, saved.read_bytes(), before["mode"])
        elif before["kind"] == "symlink":
            create_link(path, before["target"])
        elif before["kind"] == "directory":
            shutil.copytree(saved, path, symlinks=True)
    receipt["status"] = "rolled_back"
    save(directory / "rollback.json", receipt)
    log(f"rollback restored {directory}")
    print(f"ROLLED_BACK {directory}; source revision/pins are recorded in rollback.json; Git work was preserved")
    return 0


def unfinished_retirement():
    backups = state_root() / "backups/cutovers"
    if backups.is_dir():
        for path in sorted(backups.glob("*/rollback.json")):
            saved = json.loads(path.read_text())
            if saved.get("operation") == "retire-gstack" and saved["status"] not in ("applied", "rolled_back", "aborted"):
                raise InstallError(f"RETIREMENT_INCOMPLETE: rollback {path.parent} before retrying")


def gstack_updaters():
    try:
        result = subprocess.run(["pgrep", "-fl", "gstack-session-update|gstack-ff-update"],
                                capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.TimeoutExpired) as error:
        print(f"WARNING cannot check GStack background updaters: {error}", file=sys.stderr)
        return []
    if result.returncode == 0:
        return result.stdout.strip().splitlines()
    if result.returncode != 1:
        print(f"WARNING cannot check GStack background updaters: pgrep exited {result.returncode}: {result.stderr.strip()}", file=sys.stderr)
    return []


def retire_gstack(source, entries):
    previous = load_install()
    validate_designation(previous)
    unfinished_retirement()
    updaters = gstack_updaters()
    if updaters:
        raise InstallError("RETIREMENT_BLOCKED: GStack background updater is running (" + "; ".join(updaters) + "); wait for it to finish, then rerun; nothing was retired")
    inventory, settings_after = gstack_inventory(previous)
    if inventory["errors"]:
        raise InstallError("RETIREMENT_BLOCKED: " + "; ".join(inventory["errors"]))
    if doctor(source, entries):
        raise InstallError("RETIREMENT_BLOCKED: run setup and repair doctor failures first; nothing was retired")
    if previous.get("gstack_retirement"):
        print("GSTACK_ALREADY_RETIRED: doctor is healthy; no changes")
        return 0
    selected = [Path(item["path"]) for item in inventory["registrations"]]
    changes, collisions = wiring(entries, selected)
    report_collisions(collisions)
    if collisions:
        raise InstallError("RETIREMENT_BLOCKED: unrelated collisions remain; nothing was retired")
    # All selected registrations precede the hook/job edits and normal relink.
    changes = {**{p: {"kind": "absent"} for p in selected}, **changes}
    settings = Path(inventory["settings"]) if settings_after is not None else None
    edits = {}
    if settings:
        edits[settings] = {"kind": "file", "data": settings_after, "mode": stat.S_IMODE(settings.stat().st_mode)}
    job = inventory["job"]
    if job["detected"] and not job["disabled"]:
        edits[Path(job["disable_file"])] = {"kind": "file", "data": b"Disabled by wstack retire-gstack; see its rollback receipt.\n", "mode": 0o600}
    install = {**previous, "gstack_retirement": {"status": "retired", "install_roots": inventory["install_roots"]}}
    changes.update(edits)
    changes[state_root() / "install.json"] = {"kind": "file", "data": (json.dumps(install, indent=2) + "\n").encode(), "mode": 0o600}
    # Atomic moves require the same device; refuse all before moving any.
    for path in selected:
        if path.lstat().st_dev != state_root().stat().st_dev:
            raise InstallError(f"RETIREMENT_BLOCKED: backup and registration are on different filesystems: {path}")
    directory, receipt = checkpoint(changes, source, selected, "retire-gstack")
    receipt["status"] = "applying"
    save(directory / "rollback.json", receipt)
    records = {Path(item["path"]): item for item in receipt["entries"]}

    def mutate(path, action):
        # Persist intent before the operation: a process death after a rename or
        # write must still make rollback preflight that entry. Pending entries
        # were never touched and may contain outside edits we must preserve.
        item = records[path]
        item["mutation"] = "applying"
        save(directory / "rollback.json", receipt)
        action()
        item["mutation"] = "applied"
        save(directory / "rollback.json", receipt)

    try:
        for item in receipt["entries"]:
            path = Path(item["path"])
            if fingerprint(path) != item["before"]:
                raise InstallError(f"Retirement target changed after backup: {path}")
        for item in receipt["entries"]:
            path = Path(item["path"])
            if path in selected:
                if fingerprint(path) != item["before"]:
                    raise InstallError(f"Retirement target changed before move: {path}")
                mutate(path, lambda: os.rename(item["path"], item["moved"]))
        for path, desired in edits.items():
            if fingerprint(path) != next(item["before"] for item in receipt["entries"] if item["path"] == str(path)):
                raise InstallError(f"Retirement target changed before write: {path}")
            mutate(path, lambda: apply(path, desired))
        # Use the same link entrypoint as updates and the shell alias. Its state
        # refresh is disabled because install.json is part of this transaction.
        planned, collisions = wiring(entries)
        if collisions or any(path not in changes or desired != changes[path] for path, desired in planned.items()):
            raise InstallError("Registration roots changed during retirement; rollback before retrying")
        def relink(path, desired):
            if path not in records or descriptor_fingerprint(desired) != records[path]["after"]:
                raise InstallError("Registration roots changed during retirement; rollback before retrying")
            mutate(path, lambda: apply(path, desired))

        if link(argparse.Namespace(install_hook=False, unlink=False, dry_run=False, refresh_allowed=False), apply_change=relink):
            raise InstallError("Normal relink did not complete")
        path = state_root() / "install.json"
        mutate(path, lambda: apply(path, changes[path]))
        if doctor(source, entries):
            raise InstallError("Post-retirement doctor failed")
        receipt["status"] = "applied"
        save(directory / "rollback.json", receipt)
        log(f"retire-gstack backup={directory} registrations={len(selected)} hooks={len(inventory['hooks'])}")
        print(f"GSTACK_RETIRED: {len(selected)} registrations, {len(inventory['hooks'])} hooks; rollback {directory.name}")
        return 0
    except (InstallError, OSError, ValueError, RuntimeError) as error:
        touched = any(item["mutation"] != "pending" for item in receipt["entries"])
        receipt["status"] = "incomplete" if touched else "aborted"
        save(directory / "rollback.json", receipt)
        if not touched:
            raise InstallError(f"RETIREMENT_ABORTED: {error}; nothing was changed; quiet outside writers before retrying. Backup retained: {directory}") from error
        raise InstallError(f"RETIREMENT_INCOMPLETE: {error}; rollback {directory}") from error


def install_hook():
    hook = Path(git(ROOT, "rev-parse", "--git-path", "hooks")) / "post-merge"
    if not hook.is_absolute():
        hook = ROOT / hook
    if hook.exists() and HOOK_MARKER not in hook.read_text():
        print(f"HOOK_SKIPPED {hook}: foreign hook; invoke scripts/link-skills.sh from it explicitly", file=sys.stderr)
        return
    text = ('#!/bin/sh\n' + HOOK_MARKER + '\n'
            '"$(git rev-parse --show-toplevel)/scripts/link-skills.sh"\n'
            'status=$?\n'
            'if [ "$status" = 3 ]; then\n'
            '  echo "skillpack: unresolved skill-name collisions; run wstack setup/doctor and explicit cutover" >&2\n'
            '  exit 0\n'
            'fi\nexit "$status"\n')
    atomic_write(hook, text.encode(), 0o755)
    print(f"hook {hook}")


def link(args, apply_change=None):
    install_source()
    may_refresh = not os.environ.get("SKILLPACK_TARGETS") or os.environ.get("WSTACK_HOME")
    if may_refresh and not args.unlink:
        validate_designation(load_install())
    entries = catalog()
    if args.install_hook:
        install_hook()
    if args.unlink:
        changes = {p: {"kind": "absent"} for t in targets() if t.is_dir() for p in t.iterdir() if is_link(p) and ROOT / "skills" in p.resolve().parents}
        collisions = []
    else:
        changes, collisions = wiring(entries)
    report_collisions(collisions)
    for path, desired in changes.items():
        if args.dry_run:
            print(f"would {'link' if desired['kind'] == 'symlink' else 'remove'} {path}" + (f" -> {desired['target']}" if desired['kind'] == 'symlink' else ""))
        else:
            (apply_change or apply)(path, desired)
            print(f"{'linked' if desired['kind'] == 'symlink' else 'removed'} {path}")
    print(f"{'COLLISIONS' if collisions else 'LINKED'}: {len(changes)} changes, {len(collisions)} collisions; names={','.join(sorted({c['name'] for c in collisions}))}")
    # The updater and post-merge hook already call this entrypoint. Refresh only
    # an installation previously designated by setup, and never unrelated state
    # while a caller is using isolated target overrides.
    if getattr(args, "refresh_allowed", False) and not args.unlink:
        previous = load_install()
        if previous.get("source", {}).get("path") == str(ROOT) and previous.get("targets") == [str(p) for p in targets()]:
            common_dependencies()
            initialize()
            source = install_source()
            updater_state()
            for path in instruction_paths():
                desired = instruction_change(path, managed_block(source))
                if fingerprint(path) != descriptor_fingerprint(desired):
                    remember_instruction(path)
                    apply(path, desired)
            hook = managed_hook()
            for path in hook_paths():
                desired = hook_change(path, hook)
                if fingerprint(path) != descriptor_fingerprint(desired):
                    remember_hook(path)
                    apply(path, desired)
            save(state_root() / "install.json", metadata(source, entries, previous))
            log(f"relink revision={source['revision']} collisions={len(collisions)}")
    return 3 if collisions else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    setup = commands.add_parser("setup", help="Create missing state, repair owned wiring and run doctor")
    setup.add_argument("--adopt", action="store_true", help="Designate this same-repository clone instead of a previous install")
    commands.add_parser("doctor", help="Read-only wiring/catalog/access checks")
    retire = commands.add_parser("retire-gstack", help="Print an evidence-based JSON plan; --apply backs up and retires registrations/hooks")
    retire.add_argument("--apply", action="store_true", help="Retire only after setup and doctor are healthy")
    updates = commands.add_parser("update", help="Installed skillpack updates and saved consent (skillpack-update alias)")
    updates.add_argument("update_args", nargs=argparse.REMAINDER, help="session, hook, check [--force], update (default), config [ask|auto|off], or snooze")
    cutover = commands.add_parser("cutover", help="Back up and replace only explicitly selected registrations")
    cutover.add_argument("--replace", action="append", default=[], help="Exact registration path to replace; repeat as needed")
    back = commands.add_parser("rollback", help="Restore exact cutover/retirement registrations, hooks and state")
    back.add_argument("backup", help="BACKUP directory or its ID printed by cutover/retire-gstack")
    instruction = commands.add_parser("instructions", help="Update or remove managed blocks, preserving user content")
    instruction.add_argument("action", choices=("write", "remove"))
    hooks_cmd = commands.add_parser("hooks", help="Update or remove managed SessionStart hooks, preserving user hooks")
    hooks_cmd.add_argument("action", choices=("write", "remove"))
    for command in (setup, instruction):
        command.add_argument("--enable-instructions", choices=("grok", "hermes"), action="append", default=[],
                             help="Opt in to this provider's managed instructions (repeatable; saved in install.json). Defaults: Claude Code and Codex.")
    links = commands.add_parser("link", help="Internal entry for link-skills.sh")
    modes = links.add_mutually_exclusive_group()
    modes.add_argument("--dry-run", action="store_true")
    modes.add_argument("--unlink", action="store_true")
    modes.add_argument("--install-hook", action="store_true")
    args = parser.parse_args()
    if args.command == "update":
        # Do not acquire setup's locks: the updater acquires its own consent lock,
        # then invokes the normal linker. Both command names share one state file.
        cmd = [sys.executable, str(ROOT / "scripts/skillpack-update.py"), *(args.update_args or ["update"])]
        if IS_WINDOWS:
            return subprocess.call(cmd)
        os.execv(sys.executable, cmd)
    if (args.command not in ("link", "doctor") and os.environ.get("SKILLPACK_TARGETS")
            and not os.environ.get("WSTACK_HOME") and not isolated_home()):
        raise InstallError("SKILLPACK_TARGETS changes registration targets only; set WSTACK_HOME or isolate HOME before state-writing commands.")
    # Recovery must work even when the current catalog, dependencies or branch
    # are broken. The receipt contains the exact objects and paths to restore.
    if args.command == "rollback":
        with lock(state_root() / ".setup.lock"), target_locks(retirement_roots()):
            return rollback(args.backup)
    if args.command == "retire-gstack" and not args.apply:
        inventory, _ = gstack_inventory()
        print(json.dumps({"command": "retire-gstack", "apply": False, **inventory, "updater_processes": gstack_updaters()}, indent=2))
        return 0
    if args.command == "link":
        install_source()  # Refuse before creating even a target lock directory.
        may_refresh = not os.environ.get("SKILLPACK_TARGETS") or os.environ.get("WSTACK_HOME")
        if may_refresh and (state_root() / "install.json").exists() and not args.unlink:
            validate_designation(load_install())
        if args.dry_run:
            return link(args)
        # Same lock order as setup/cutover: state first, then provider roots.
        with ExitStack() as stack:
            args.refresh_allowed = bool(may_refresh and state_root().is_dir())
            if args.refresh_allowed:
                stack.enter_context(lock(state_root() / ".setup.lock"))
            stack.enter_context(target_locks())
            return link(args)
    source = install_source()
    entries = catalog()
    if args.command == "doctor":
        return doctor(source, entries)
    if args.command == "retire-gstack":
        # Refuse a missing/broken setup before creating state or lock files.
        unfinished_retirement()
        if doctor(source, entries):
            raise InstallError("RETIREMENT_BLOCKED: run setup and repair doctor failures first; nothing was retired")
        with lock(state_root() / ".setup.lock"), target_locks(retirement_roots()):
            return retire_gstack(install_source(), catalog())
    with lock(state_root() / ".setup.lock"):
        initialize()
        previous = load_install()
        providers = instruction_providers(previous, getattr(args, "enable_instructions", []))
        validate_designation(previous, getattr(args, "adopt", False))
        updater_state()
        if (args.command not in ("instructions", "hooks")) or args.action == "write":
            common_dependencies()
        if args.command == "instructions":
            for path in instruction_paths(providers):
                before = fingerprint(path)
                desired = instruction_change(path, managed_block(source) if args.action == "write" else b"")
                if before != descriptor_fingerprint(desired):
                    apply_instruction(path, desired, before)
            save(state_root() / "install.json", metadata(source, entries, previous, providers))
            log("instructions " + args.action)
            return 0
        if args.command == "hooks":
            desired_hook = managed_hook() if args.action == "write" else None
            for path in hook_paths(providers):
                before = fingerprint(path)
                desired = hook_change(path, desired_hook)
                if before != descriptor_fingerprint(desired):
                    apply_hook(path, desired, before)
            save(state_root() / "install.json", metadata(source, entries, previous, providers))
            log("hooks " + args.action)
            return 0
        with target_locks():
            source = install_source()
            entries = catalog()  # A concurrent update may have advanced while waiting for locks.
            selected = [absolute(p) for p in getattr(args, "replace", [])]
            roots = replaceable_roots()
            for path in selected:
                if path.parent not in roots or path.parent.resolve() not in [r.resolve() for r in roots] or not os.path.lexists(path):
                    raise InstallError(f"--replace must name an existing direct registration in a detected skill root: {path}")
                names = {effective_name(skill, foreign=True) for _, skill in registrations(path.parent) if _ == path}
                if not names.intersection(entries):
                    raise InstallError(f"--replace does not contain a catalog effective name: {path}")
            changes, collisions = setup_changes(source, entries, previous, selected, providers)
            report_collisions(collisions)
            if args.command == "cutover":
                if collisions:
                    raise InstallError("CUTOVER_BLOCKED: unresolved required-name collision; select every conflicting registration explicitly with --replace")
                directory, receipt = checkpoint(changes, source)
                receipt["status"] = "applying"
                save(directory / "rollback.json", receipt)
            for index, (path, desired) in enumerate(changes.items()):
                if args.command == "cutover" and fingerprint(path) != receipt["entries"][index]["before"]:
                    raise InstallError(f"Cutover target changed after backup: {path}; rollback backup retained at {directory}")
                if args.command == "cutover" and receipt["entries"][index]["moved"]:
                    # Never recursively delete the previous registration. An
                    # atomic move makes interruption recoverable at every step.
                    # Cross-filesystem moves fail safely before changing it.
                    os.rename(path, receipt["entries"][index]["moved"])
                if path in instruction_paths(providers):
                    remember_instruction(path)
                if path in hook_paths(providers):
                    remember_hook(path)
                apply(path, desired)
            if args.command == "cutover":
                receipt["status"] = "applied"
                save(directory / "rollback.json", receipt)
            log(f"{args.command} revision={source['revision']} collisions={len(collisions)}")
            return doctor(install_source(), entries)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (InstallError, OSError, ValueError, KeyError, TypeError, RuntimeError) as error:
        print(f"SETUP_FAILED: {error}", file=sys.stderr)
        raise SystemExit(1)
