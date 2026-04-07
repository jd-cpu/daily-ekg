#!/usr/bin/env python3
"""
PTB-XL → Daily EKG Data Pipeline
==================================
Downloads PTB-XL records, renders 12-lead ECG images, outputs JSON card data.

Usage:
    python scripts/build_dataset.py                  # 15 cards/class (quick test)
    python scripts/build_dataset.py --all            # entire PTB-XL dataset
    python scripts/build_dataset.py --per-class 100  # custom limit
    python scripts/build_dataset.py --all --workers 8

Outputs:
    public/ecg/*.png              — 12-lead ECG images
    src/lib/ekgData.ts            — TypeScript re-export (imports JSON)
    public/data/ekg-cards.json    — card metadata (auto-imported by ekgData.ts)
"""

import argparse
import ast
import os
import json
import random
import sys
import time
import urllib.request
import urllib.error
from pathlib import Path
from typing import Optional

# ── Path constants ─────────────────────────────────────────────────────────────
SCRIPT_DIR = Path(__file__).resolve().parent
ROOT       = SCRIPT_DIR.parent
DATA_DIR   = SCRIPT_DIR / "data" / "ptb-xl"
IMG_OUT    = ROOT / "public" / "ecg"
JSON_OUT   = ROOT / "public" / "data" / "ekg-cards.json"
TS_OUT     = ROOT / "src" / "lib" / "ekgData.ts"

BASE_URL   = "https://physionet.org/files/ptb-xl/1.0.3"

# ── Diagnosis configuration ────────────────────────────────────────────────────
TARGET_DIAGNOSES: dict[str, str] = {
    "NORM":  "Normal Sinus Rhythm",
    "AFIB":  "Atrial Fibrillation",
    "AFLT":  "Atrial Flutter",
    "STACH": "Sinus Tachycardia",
    "SBRAD": "Sinus Bradycardia",
    "1AVB":  "1st Degree AV Block",
    "LBBB":  "Left Bundle Branch Block",
    "RBBB":  "Right Bundle Branch Block",
    "LAHB":  "Left Anterior Fascicular Block",
    "WPW":   "Wolff-Parkinson-White Syndrome",
    "LVH":   "Left Ventricular Hypertrophy",
    "IMI":   "Inferior MI",
    "ASMI":  "Anteroseptal MI",
    "ALMI":  "Anterolateral MI",
}

ALL_LABELS = sorted(set(TARGET_DIAGNOSES.values()))

DIFFICULTY: dict[str, int] = {
    "Normal Sinus Rhythm":            1,
    "Atrial Fibrillation":            1,
    "Sinus Tachycardia":              1,
    "Sinus Bradycardia":              1,
    "Atrial Flutter":                 2,
    "1st Degree AV Block":            2,
    "Left Bundle Branch Block":       2,
    "Right Bundle Branch Block":      2,
    "Left Anterior Fascicular Block": 3,
    "Wolff-Parkinson-White Syndrome": 3,
    "Left Ventricular Hypertrophy":   2,
    "Inferior MI":                    2,
    "Anteroseptal MI":                3,
    "Anterolateral MI":               3,
}

DISTRACTORS: dict[str, list[str]] = {
    "Normal Sinus Rhythm":            ["Sinus Tachycardia", "Sinus Bradycardia", "Atrial Fibrillation", "1st Degree AV Block"],
    "Atrial Fibrillation":            ["Atrial Flutter", "Normal Sinus Rhythm", "Sinus Tachycardia", "Multifocal Atrial Tachycardia"],
    "Atrial Flutter":                 ["Atrial Fibrillation", "Sinus Tachycardia", "Normal Sinus Rhythm", "2nd Degree AV Block (2:1)"],
    "Sinus Tachycardia":              ["Atrial Fibrillation", "Normal Sinus Rhythm", "Supraventricular Tachycardia", "Atrial Flutter"],
    "Sinus Bradycardia":              ["Normal Sinus Rhythm", "1st Degree AV Block", "2nd Degree AV Block", "Complete Heart Block"],
    "1st Degree AV Block":            ["Normal Sinus Rhythm", "Sinus Bradycardia", "2nd Degree AV Block (Wenckebach)", "Complete Heart Block"],
    "Left Bundle Branch Block":       ["Right Bundle Branch Block", "Left Anterior Fascicular Block", "Normal Sinus Rhythm", "Ventricular Tachycardia"],
    "Right Bundle Branch Block":      ["Left Bundle Branch Block", "Wolff-Parkinson-White Syndrome", "Normal Sinus Rhythm", "Left Anterior Fascicular Block"],
    "Left Anterior Fascicular Block": ["Right Bundle Branch Block", "Left Bundle Branch Block", "Left Posterior Fascicular Block", "Normal Sinus Rhythm"],
    "Wolff-Parkinson-White Syndrome": ["Left Bundle Branch Block", "Right Bundle Branch Block", "Supraventricular Tachycardia", "Normal Sinus Rhythm"],
    "Left Ventricular Hypertrophy":   ["Right Ventricular Hypertrophy", "Left Bundle Branch Block", "Normal Sinus Rhythm", "Hypertrophic Cardiomyopathy"],
    "Inferior MI":                    ["Normal Sinus Rhythm", "Right Bundle Branch Block", "Anteroseptal MI", "ST Depression (Non-specific)"],
    "Anteroseptal MI":                ["Normal Sinus Rhythm", "Left Bundle Branch Block", "Inferior MI", "Benign Early Repolarisation"],
    "Anterolateral MI":               ["Normal Sinus Rhythm", "Left Bundle Branch Block", "Pericarditis", "Anteroseptal MI"],
}

# ── Helpers ────────────────────────────────────────────────────────────────────

def step(n: int, total: int, msg: str) -> None:
    print(f"\n[{n}/{total}] {msg}")


def _ssl_context():
    import ssl
    try:
        import certifi
        ctx = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        ctx = ssl.create_default_context()
    try:
        ctx.check_hostname = True
        ctx.verify_mode    = ssl.CERT_REQUIRED
        import urllib.request as _ur
        _ur.urlopen("https://physionet.org", context=ctx, timeout=5)
    except Exception:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode    = ssl.CERT_NONE
    return ctx


_SSL_CTX = None


def download_file(url: str, dest: Path, label: str = "") -> bool:
    global _SSL_CTX
    import ssl

    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        return True

    if _SSL_CTX is None:
        _SSL_CTX = _ssl_context()

    display = label or dest.name
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        tmp = dest.with_suffix(dest.suffix + ".tmp")

        with urllib.request.urlopen(req, context=_SSL_CTX, timeout=60) as resp:
            total = int(resp.headers.get("Content-Length", 0))
            done  = 0
            with open(tmp, "wb") as f:
                while True:
                    chunk = resp.read(65536)
                    if not chunk:
                        break
                    f.write(chunk)
                    done += len(chunk)
                    if total:
                        pct = done * 100 // total
                        mb  = done / 1_048_576
                        print(f"  ↓ {display}  {pct:3d}%  ({mb:.1f} MB)", end="\r", flush=True)
                    else:
                        mb = done / 1_048_576
                        print(f"  ↓ {display}  ({mb:.1f} MB)", end="\r", flush=True)

        tmp.rename(dest)
        size_mb = dest.stat().st_size / 1_048_576
        print(f"  ✓ {display}  ({size_mb:.1f} MB)          ")
        return True
    except urllib.error.HTTPError as e:
        print(f"\n  ✗ HTTP {e.code} for {url}")
        return False
    except Exception as e:
        print(f"\n  ✗ {e}")
        return False


def parse_scp_codes(raw: str) -> dict[str, float]:
    try:
        return ast.literal_eval(raw)
    except Exception:
        return {}


def dominant_code(scp: dict[str, float]) -> Optional[tuple[str, float]]:
    if not scp:
        return None
    best = max(scp.items(), key=lambda kv: kv[1])
    return best if best[1] > 0 else None


def make_options(correct: str, label_pool: list[str], rng: random.Random) -> list[str]:
    seen: set[str] = {correct}
    distractors: list[str] = []
    for d in DISTRACTORS.get(correct, []):
        if d not in seen:
            seen.add(d)
            distractors.append(d)
        if len(distractors) == 3:
            break
    if len(distractors) < 3:
        fallback = [l for l in label_pool if l not in seen]
        rng.shuffle(fallback)
        while len(distractors) < 3 and fallback:
            d = fallback.pop()
            seen.add(d)
            distractors.append(d)
    opts = [correct] + distractors[:3]
    rng.shuffle(opts)
    seen2: set[str] = set()
    unique = []
    for o in opts:
        if o not in seen2:
            seen2.add(o)
            unique.append(o)
    return unique


# ── ECG renderer ───────────────────────────────────────────────────────────────

LEAD_LAYOUT = [
    (0,  0, 0), (3,  0, 1), (6,  0, 2), (9,  0, 3),
    (1,  1, 0), (4,  1, 1), (7,  1, 2), (10, 1, 3),
    (2,  2, 0), (5,  2, 1), (8,  2, 2), (11, 2, 3),
]
LEAD_NAMES = ["I", "II", "III", "aVR", "aVL", "aVF",
              "V1", "V2", "V3", "V4", "V5", "V6"]

MM_PER_IN   = 25.4
SPEED       = 25.0
GAIN        = 10.0
PANEL_S     = 2.5
Y_MIN, Y_MAX = -2.0, 2.0
Y_RANGE     = Y_MAX - Y_MIN
PANEL_W_MM  = PANEL_S  * SPEED
PANEL_H_MM  = Y_RANGE  * GAIN
PANEL_W_IN  = PANEL_W_MM / MM_PER_IN
PANEL_H_IN  = PANEL_H_MM / MM_PER_IN

C_FIG   = "#f5f5f0"
C_AX    = "#ffffff"
C_MINOR = "#ffd0d0"
C_MAJOR = "#e89090"
C_TRACE = "#cc0000"
C_LABEL = "#444444"


def render_ecg(args_tuple: tuple) -> tuple[int, bool]:
    """Worker function — must be top-level for multiprocessing pickling."""
    ecg_id, rec_path_str, out_path_str, dpi = args_tuple
    import numpy as np

    try:
        import wfdb
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return ecg_id, False

    try:
        rec = wfdb.rdrecord(str(rec_path_str))
    except Exception:
        return ecg_id, False

    sig: np.ndarray = rec.p_signal
    fs: int         = rec.fs

    if sig is None or sig.shape[1] < 12:
        return ecg_id, False

    n = min(int(10 * fs), sig.shape[0])
    sig = sig[:n, :]
    sig = np.where(np.isnan(sig), 0.0, sig)
    bl_n = min(int(0.5 * fs), n)
    sig  = sig - np.median(sig[:bl_n, :], axis=0)

    LM, RM = 0.18, 0.12
    TM, BM = 0.35, 0.18
    ROW_GAP    = 0.08
    RHYTHM_GAP = 0.12

    N_COLS, N_ROWS = 4, 3
    fig_w = LM + N_COLS * PANEL_W_IN + RM
    fig_h = TM + N_ROWS * (PANEL_H_IN + ROW_GAP) + RHYTHM_GAP + PANEL_H_IN + BM

    fig = plt.figure(figsize=(fig_w, fig_h), facecolor=C_FIG, dpi=dpi)
    col_s = int(PANEL_S * fs)

    def get_chunk(lead_i: int, col: int):
        s = col * col_s
        e = min(s + col_s, n)
        t = np.linspace(col * PANEL_S, col * PANEL_S + PANEL_S, e - s)
        return t, sig[s:e, lead_i]

    def add_axes(col: int, row: int):
        l = (LM + col * PANEL_W_IN) / fig_w
        dist = TM + row * (PANEL_H_IN + ROW_GAP)
        b = 1.0 - (dist + PANEL_H_IN) / fig_h
        return fig.add_axes([l, b, PANEL_W_IN / fig_w, PANEL_H_IN / fig_h])

    def style_ax(ax, t0: float, t1: float) -> None:
        ax.set_facecolor(C_AX)
        ax.set_xlim(t0, t1)
        ax.set_ylim(Y_MIN, Y_MAX)
        ax.set_xticks(np.arange(t0, t1 + 1e-9, 0.04), minor=True)
        ax.set_yticks(np.arange(Y_MIN, Y_MAX + 1e-9, 0.1), minor=True)
        ax.set_xticks(np.arange(t0, t1 + 1e-9, 0.20))
        ax.set_yticks(np.arange(Y_MIN, Y_MAX + 1e-9, 0.5))
        ax.grid(which="minor", color=C_MINOR, linewidth=0.35, zorder=1)
        ax.grid(which="major", color=C_MAJOR, linewidth=0.80, zorder=2)
        ax.tick_params(which="both", left=False, bottom=False,
                       labelleft=False, labelbottom=False)
        for sp in ax.spines.values():
            sp.set_color(C_MAJOR)
            sp.set_linewidth(0.8)

    for (lead_i, row, col) in LEAD_LAYOUT:
        ax = add_axes(col, row)
        t, s = get_chunk(lead_i, col)
        style_ax(ax, t[0], t[-1])
        ax.plot(t, s, color=C_TRACE, linewidth=0.85, antialiased=True, zorder=3)
        ax.text(t[0] + 0.025, Y_MAX - 0.12, LEAD_NAMES[lead_i],
                color=C_LABEL, fontsize=7.5, fontweight="bold",
                fontfamily="monospace", va="top", zorder=4)

    rhythm_top = TM + N_ROWS * (PANEL_H_IN + ROW_GAP) + RHYTHM_GAP
    l = LM / fig_w
    b = 1.0 - (rhythm_top + PANEL_H_IN) / fig_h
    ax_r = fig.add_axes([l, b, (N_COLS * PANEL_W_IN) / fig_w, PANEL_H_IN / fig_h])
    t_full = np.linspace(0, n / fs, n)
    style_ax(ax_r, 0.0, n / fs)
    ax_r.plot(t_full, sig[:, 1], color=C_TRACE, linewidth=0.85, antialiased=True, zorder=3)
    ax_r.text(0.025, Y_MAX - 0.12, "II  (rhythm strip)",
              color=C_LABEL, fontsize=7.5, fontweight="bold",
              fontfamily="monospace", va="top", zorder=4)

    out_path = Path(out_path_str)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=dpi, bbox_inches="tight",
                facecolor=C_FIG, edgecolor="none")
    plt.close(fig)
    return ecg_id, True


# ── TypeScript shim ────────────────────────────────────────────────────────────

TS_CONTENT = """\
// AUTO-GENERATED by scripts/build_dataset.py — do not edit manually.

import cardsJson from "../../public/data/ekg-cards.json";

export type EKGCard = {
  id: string;
  imageUrl: string;
  options: string[];
  correctAnswer: string;
  difficultyClass: number;
};

export const mockEKGCards: EKGCard[] = cardsJson as EKGCard[];

export const difficultyLabel: Record<number, string> = {
  1: "Class I — Basic",
  2: "Class II — Intermediate",
  3: "Class III — Advanced",
};
"""


# ── Main ───────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="Build Daily EKG dataset from PTB-XL")
    parser.add_argument("--all", action="store_true",
                        help="Include ALL matching records (ignores --per-class, lowers min-confidence to 50)")
    parser.add_argument("--per-class", type=int, default=15,
                        help="Max cards per diagnosis class (default: 15, ignored with --all)")
    parser.add_argument("--min-confidence", type=float, default=80.0,
                        help="Min label confidence %% (default: 80, auto-50 with --all)")
    parser.add_argument("--workers", type=int, default=4,
                        help="Parallel render workers (default: 4)")
    parser.add_argument("--dpi", type=int, default=100,
                        help="Image DPI — 100 is ~40 KB/image, 150 is ~80 KB (default: 100)")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if args.all:
        per_class     = 10_000_000  # effectively unlimited
        min_conf      = args.min_confidence if args.min_confidence != 80.0 else 50.0
    else:
        per_class     = args.per_class
        min_conf      = args.min_confidence

    rng = random.Random(args.seed)
    TOTAL_STEPS = 5

    # ── Step 1: Dependencies ──────────────────────────────────────────────────
    step(1, TOTAL_STEPS, "Checking Python dependencies…")
    try:
        import pandas as pd      # noqa: F401
        import numpy as np       # noqa: F401
        import wfdb              # noqa: F401
        import matplotlib        # noqa: F401
        print("  ✓ All dependencies present")
    except ImportError as e:
        print(f"  ✗ Missing: {e.name}  →  pip install -r scripts/requirements.txt")
        sys.exit(1)

    # ── Step 2: Metadata ──────────────────────────────────────────────────────
    step(2, TOTAL_STEPS, "Downloading PTB-XL metadata…")
    db_csv  = DATA_DIR / "ptbxl_database.csv"
    scp_csv = DATA_DIR / "scp_statements.csv"

    if not (download_file(f"{BASE_URL}/ptbxl_database.csv", db_csv, "ptbxl_database.csv") and
            download_file(f"{BASE_URL}/scp_statements.csv", scp_csv, "scp_statements.csv")):
        print("  ✗ Metadata download failed.")
        sys.exit(1)

    # ── Step 3: Select records ────────────────────────────────────────────────
    step(3, TOTAL_STEPS, "Selecting records…")
    import pandas as pd  # type: ignore
    from collections import defaultdict

    df = pd.read_csv(db_csv, index_col="ecg_id")
    df["scp_parsed"] = df["scp_codes"].apply(parse_scp_codes)

    rows = []
    for ecg_id, row in df.iterrows():
        result = dominant_code(row["scp_parsed"])
        if result is None:
            continue
        code, conf = result
        if code not in TARGET_DIAGNOSES:
            continue
        if conf < min_conf:
            continue
        rows.append({
            "ecg_id":    ecg_id,
            "label":     TARGET_DIAGNOSES[code],
            "confidence": conf,
            "filename":  row["filename_lr"],
        })

    by_label: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_label[r["label"]].append(r)

    selected: list[dict] = []
    for label, records in sorted(by_label.items()):
        rng.shuffle(records)
        chosen = records[:per_class]
        selected.extend(chosen)
        print(f"  {label:<40} {len(chosen):>4} records  (pool: {len(records)})")

    if not selected:
        print("\n  ✗ No records matched. Try --min-confidence 50 or lower.")
        sys.exit(1)

    rng.shuffle(selected)
    print(f"\n  → {len(selected)} records across {len(by_label)} classes")
    if args.all:
        est_gb = len(selected) * 45_000 / 1e9
        est_min = len(selected) / args.workers / 4  # ~4 renders/s per worker
        print(f"  → Estimated images: ~{est_gb:.1f} GB  |  render time: ~{est_min:.0f} min @ {args.workers} workers")
        confirm = input("\n  Proceed? [y/N] ").strip().lower()
        if confirm != "y":
            sys.exit(0)

    # ── Step 4: Download signal files ─────────────────────────────────────────
    step(4, TOTAL_STEPS, f"Downloading {len(selected)} ECG signal files…")

    failed_downloads: set[int] = set()
    for i, rec in enumerate(selected, 1):
        rel = rec["filename"]
        prefix = f"[{i:>{len(str(len(selected)))}}/{len(selected)}]"
        all_ok = True
        for ext in (".dat", ".hea"):
            url  = f"{BASE_URL}/{rel}{ext}"
            dest = DATA_DIR / f"{rel}{ext}"
            if not download_file(url, dest, f"{prefix} {Path(rel).name}{ext}"):
                all_ok = False
        if not all_ok:
            failed_downloads.add(rec["ecg_id"])

    if failed_downloads:
        print(f"\n  ⚠  {len(failed_downloads)} records failed to download — skipping")
        selected = [r for r in selected if r["ecg_id"] not in failed_downloads]

    # ── Step 5: Render + emit JSON ────────────────────────────────────────────
    step(5, TOTAL_STEPS, f"Rendering {len(selected)} ECG images (workers={args.workers}, dpi={args.dpi})…")
    IMG_OUT.mkdir(parents=True, exist_ok=True)

    # Build render task list (skip already-rendered)
    render_tasks = []
    skip_count   = 0
    for rec in selected:
        ecg_id   = rec["ecg_id"]
        img_name = f"ecg_{ecg_id:05d}.png"
        img_path = IMG_OUT / img_name
        if img_path.exists():
            skip_count += 1
            continue
        render_tasks.append((
            ecg_id,
            str(DATA_DIR / rec["filename"]),
            str(img_path),
            args.dpi,
        ))

    if skip_count:
        print(f"  ↷  {skip_count} images already rendered — skipping")

    # Parallel render
    import concurrent.futures
    render_results: dict[int, bool] = {}

    if render_tasks:
        with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:
            futures = {pool.submit(render_ecg, t): t[0] for t in render_tasks}
            done_count = 0
            for fut in concurrent.futures.as_completed(futures):
                ecg_id, ok = fut.result()
                render_results[ecg_id] = ok
                done_count += 1
                total_render = len(render_tasks)
                status = "✓" if ok else "✗"
                print(f"  [{done_count:>{len(str(total_render))}}/{total_render}] ecg_{ecg_id:05d}.png {status}",
                      end="\r" if done_count < total_render else "\n", flush=True)

    # Build card list (all selected, whether newly rendered or previously cached)
    cards: list[dict] = []
    failed_render = 0
    for rec in selected:
        ecg_id   = rec["ecg_id"]
        label    = rec["label"]
        img_name = f"ecg_{ecg_id:05d}.png"
        img_path = IMG_OUT / img_name

        # If it was a new render, check if it succeeded
        if ecg_id in render_results and not render_results[ecg_id]:
            failed_render += 1
            continue
        # If cached (not in render_results), verify file exists
        if ecg_id not in render_results and not img_path.exists():
            failed_render += 1
            continue

        options = make_options(label, ALL_LABELS, rng)
        cards.append({
            "id":              f"ptbxl-{ecg_id}",
            "imageUrl":        f"/ecg/{img_name}",
            "options":         options,
            "correctAnswer":   label,
            "difficultyClass": DIFFICULTY.get(label, 2),
        })

    # Write JSON
    JSON_OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(JSON_OUT, "w", encoding="utf-8") as f:
        json.dump(cards, f, ensure_ascii=False, separators=(",", ":"))

    # Write TS shim (always overwrites to stay in sync with type)
    TS_OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(TS_OUT, "w", encoding="utf-8") as f:
        f.write(TS_CONTENT)

    print(f"\n{'─'*60}")
    print(f"  ✓  {len(cards)} cards generated")
    print(f"  ✗  {failed_render} renders failed")
    img_mb = sum((IMG_OUT / f"ecg_{r['ecg_id']:05d}.png").stat().st_size
                 for r in selected
                 if (IMG_OUT / f"ecg_{r['ecg_id']:05d}.png").exists()) / 1_048_576
    print(f"  Images  →  public/ecg/         ({img_mb:.0f} MB, {len(cards)} PNGs)")
    print(f"  Data    →  public/data/ekg-cards.json")
    print(f"  Types   →  src/lib/ekgData.ts")
    print(f"{'─'*60}\n")


if __name__ == "__main__":
    main()
