# Acquisition and transcription

Identify source format and preserve provenance before analysis.

| Input | Required handling |
|---|---|
| EPUB/PDF/book text | Extract text, identify book/part/chapter/section hierarchy, preserve original file if supplied. |
| Audio/podcast | Transcribe with ElevenLabs Scribe v2 for timed segments and diarization; preserve raw audio when available. Do not use Whisper/Groq unless Will explicitly authorizes a one-off exception after ElevenLabs is blocked. |
| YouTube/video | Prefer trustworthy native captions/chapters when available; otherwise transcribe with ElevenLabs Scribe v2; preserve URL and transcript. Do not use Whisper/Groq as an automatic fallback. |
| Existing transcript | Normalize timestamps/speakers if present; preserve original transcript. |

For podcasts/video, ElevenLabs Scribe v2 is the default required transcription path, not Whisper:

- `model_id=scribe_v2`.
- `diarize=true` to annotate which speaker is currently talking.
- `timestamps_granularity=word` for the default pipeline. Word-level timestamps are precise enough for citations, chaptering, quote lookup, and speaker-turn reconstruction.
- Avoid `timestamps_granularity=character` by default; use it only for special cases like subtitle alignment, exact quote clipping, or forensic transcript repair where character-level timing is worth the extra payload/noise.
- `tag_audio_events=true` to preserve events such as laughter.
- `num_speakers` when known; otherwise let the model infer within its supported limit.
- `source_url` may be used for hosted audio/video and supported video URLs; otherwise upload a file or cloud storage URL.
- If ElevenLabs is unavailable or unsuitable, stop and report the blocker. Do **not** silently fall back to Whisper/Groq; use those only if Will explicitly authorizes that exception for the run.

#### Single-job Scribe for long files

When diarization/speaker alignment matters for a long podcast/video, preserve
full-file context by submitting **one** Scribe job. Do not promote manually
chunked transcription as canonical unless Will explicitly authorizes that
tradeoff for the run.

Preferred order:

1. `source_url` / `cloud_storage_url` for a hosted full audio/video file.
2. `webhook=true` async Scribe job for a full local file upload.
3. Direct blocking full-file upload with a deliberately long read timeout.
4. Manual chunking only as provisional fallback or explicitly authorized canonical
   fallback.

For `webhook=true`:

- Use a public HTTPS receiver such as ngrok or Cloudflare Tunnel.
- Create/reuse an ElevenLabs workspace webhook and confirm `usage` includes
  `Speech to Text`; a generic webhook with `usage: []` will fail with
  `invalid_webhook_id` or `no_webhooks_configured`.
- Include stable `webhook_metadata` such as job id, source slug, and intended
  output prefix. Some SDKs require this field as a JSON string rather than a
  nested object in multipart form data.
- Keep API keys out of process arguments, logs, and chat. Pass keys through the
  environment or SDK configuration only.
- Persist the raw webhook body and headers, then extract
  `data.transcription` as the canonical transcript object.
- If the receiver gets a large payload but the local caller did not get a body,
  the webhook payload wins; validate the artifact on disk, not the client prose.

After receiving a Scribe webhook payload, run the bundled normalizer:

```bash
node "<longform-dir>/scripts/scribe-webhook-artifacts.mjs" \
  --input /path/to/webhook/latest.json \
  --out-dir /path/to/work \
  --prefix transcript.single.webhook \
  --window-seconds 600
```

The helper accepts either the full webhook payload (`data.transcription`) or a
raw Scribe transcript object and writes:

- `{prefix}.raw.json` — canonical Scribe transcription object;
- `{prefix}.raw.md` — readable timestamped transcript;
- `{prefix}.segments.json` — normalized segment list;
- `{prefix}.validation.json` — parseability, timestamp coverage, speaker/count
  summary;
- `{prefix}.artifacts.json` — artifact manifest;
- `windows-{prefix}/` — fixed-duration Markdown windows for worker-safe chaptering.

Treat Scribe diarization as useful but fallible metadata. Even a single full-file
job can under-separate speakers; if speaker counts/turns are lopsided, chapter
and digest workers must rely on timestamps, content, host/guest context, and
quote verification rather than raw `speaker_0`/`speaker_1` labels alone.

Produce both:

1. `transcript.raw.json` or a more specific single-job variant such as
   `transcript.single.webhook.raw.json` — machine-readable canonical transcript
   with provider response/transcription object, timestamps, speaker labels,
   source URL/file metadata.
2. `transcript.raw.md` or `transcript.single.webhook.raw.md` — readable
   timestamped transcript.

Citations for audio/video should use timestamps:
`[Source: {title}#t=00:42:17]`.


Resolve `<longform-dir>` through this skill's real installed path. These are
conditional media mechanics, not a research-model policy. Discover the current
provider interface before submission. Paid transcription, a public receiver or
uploading private source media must be within the task's existing authority;
do not set up tunnels or services as an unrequested side effect. If the required
path is unavailable, preserve what exists and report the gap; inspect existing
provider jobs/artifacts before retrying so an uncertain response does not cause
a duplicate paid job.
