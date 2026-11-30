# TASK-004 — local speech recognition and translation

This is **near-real-time segmented inference**, not token-level streaming. The seller explicitly enables AI Translation after starting the existing Studio stream. English speech enters a dedicated local PCM WebSocket, real Whisper recognizes it, and real Marian translates finalized segments into Simplified Chinese. English viewers receive the original recognized text. Subtitles are a per-viewer information layer; the shared WebRTC frames/audio are unchanged. No STT API, external translation API, credentials, TTS service or paid infrastructure is used.

## Feasibility gate and selected models

| Candidate | Evaluation / decision |
| --- | --- |
| faster-whisper + Whisper tiny.en | Selected. Actual Python 3.12 macOS ARM64 wheels installed, int8 CPU inference verified. Tiny English model is sufficient for the short controlled fixture; quality is not certified for accents/noisy venues. Shares CTranslate2 with translation. Model/download/load/inference observations are in the report. |
| MLX Whisper | Official Apple MLX implementation supports Apple Silicon GPU. Not installed: the selected CPU runtime already met the measured P0 target, so a second ASR stack was unnecessary. No claim of measured MLX performance. |
| whisper.cpp | Practical native implementation, but would add a separate build/model integration. Not installed or benchmarked for this task. |
| Marian OPUS eng-zho | Selected. Original official NPZ archive converted locally with CTranslate2 MarianConverter to int8; separate SentencePiece source/target models, `>>cmn_Hans<<` prefix for Simplified Mandarin. Genuine Chinese output verified, with conservative numerical/currency/name checks. |
| NLLB distilled 600M | Not selected. Official card identifies a research-oriented model and CC BY-NC 4.0, unsuitable as the default for this commercial-use prototype. Not installed, downloaded or benchmarked. |
| Local multilingual LLM | Not selected. Larger download/memory/prompting surface without a demonstrated P0 need; no invented performance comparison. |

Primary references: [faster-whisper](https://github.com/SYSTRAN/faster-whisper), [converted Whisper tiny.en card](https://huggingface.co/Systran/faster-whisper-tiny.en), [Marian conversion](https://opennmt.net/CTranslate2/guides/marian.html), [official eng-zho model card](https://huggingface.co/Helsinki-NLP/opus-mt-en-zh), [MLX Whisper](https://github.com/ml-explore/mlx-examples/tree/main/whisper), [whisper.cpp](https://github.com/ggml-org/whisper.cpp), [NLLB card](https://huggingface.co/facebook/nllb-200-distilled-600M).

### Licenses and attribution

- Whisper tiny.en conversion: Systran's converted OpenAI Whisper tiny.en, model card MIT. faster-whisper and CTranslate2 are MIT implementations; SentencePiece is Apache 2.0; NumPy is BSD-3-Clause. Preserve installed dependency notices when redistributing software.
- Translation attribution: **Helsinki-NLP / OPUS-MT / Tatoeba-Challenge, eng-zho `opus-2020-07-17`**, [original archive](https://object.pouta.csc.fi/Tatoeba-MT-models/eng-zho/opus-2020-07-17.zip), [research project](https://github.com/Helsinki-NLP/Tatoeba-Challenge/tree/master/models/eng-zho). The original archive's actual LICENSE is **Creative Commons Attribution 4.0 International**. The Hugging Face card lists Apache 2.0; this discrepancy is explicitly retained here. The selected original archive is handled under its included CC BY 4.0 terms, with attribution/source links and notice that this task converts/quantizes its weights to CTranslate2 int8. Setup preserves the archive's LICENSE and README alongside the converted weights. Commercial use is not excluded by CC BY 4.0 itself; this is not legal clearance for every dataset, jurisdiction or competition rule. No weights are redistributed in Git.
- Test speech is explicitly generated with the installed macOS Samantha voice from the original test text in `scripts/generate_test_speech.py`, for automated testing only. No system voice assets or generated audio are committed. This is not customer speech, market research or a TTS product feature. Other platforms may supply an appropriately licensed 16 kHz mono PCM WAV via `SPEECH_FIXTURE`; record its provenance separately.

## Reproducible setup

Run from the repository root, with Python 3.12/uv installed:

```sh
uv sync --project backend --extra speech --frozen
uv run --project backend --extra speech python scripts/setup_speech_models.py
```

Setup alone accesses model sources. It pins Whisper revision `0d3d19a32d3338f10357c0889762bd8d64bbdeba` and verifies Marian archive SHA256 `ab90e5583fa3ec46d8c5c50f106cbd65221978cd052c7e2059981439325ae24b`. The original archive is about 289 MB; the selected Whisper download is about 76 MB. Combined installed runtime files were measured at 163,740,089 bytes; extraction/conversion caches add disk usage (about 744 MiB total in this work session). Setup may transiently need substantially more memory/disk than runtime. It does not download every candidate.

The default model directory is ignored `.models/` at the repository root. To place models elsewhere, pass `--directory /your/model/path` to setup and set `BC_SPEECH_MODELS_DIR=/your/model/path` for the backend. Do not commit weights, archives, caches, audio recordings or credentials. Keep LICENSE/README with any copies of the model weights.

Start with the existing workflow plus the optional speech dependency extra:

```sh
uv run --project backend --extra speech uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --ws-max-size 131072
# In another terminal:
cd frontend
pnpm dev
```

Ordinary `uv run --project backend ...` without the extra still supports the accepted catalog/WebRTC application. Enabling AI without installed dependencies/weights reports unavailable; it never invents a transcript or disconnects the media stream. Restart the backend after installing/fixing model files. Models are loaded once, lazily on explicit first activation, warmed up once, and shared across local sessions. App shutdown unloads them. No model reload per segment or hidden runtime download.

## Demo

1. Enable camera/microphone and start a normal Studio stream. Join two independent viewer contexts using its link.
2. Choose English or 简体中文 under each viewer's Subtitle language; subtitles can be disabled independently. Preferences survive viewer reconnect and do not recreate PCs.
3. In Studio select English (the implemented P0 source) and click **Enable AI translation**. Wait for ready, pause briefly, then speak. The first incomplete utterance already in progress at activation/recovery is discarded until an observed quiet onset; do not start a sentence while the model is initializing.
4. Studio displays original recognized speech, status, active targets, queue depth and measured capture-end→transcript latency. Viewers display their own localized final subtitles below remote video. No burned-in shared subtitles.
5. Muting stops the adapter, discards partial audio, invalidates pending results/caches and clears subtitles. Unmute resumes a fresh speech generation. End/leaving Studio closes speech resources along with the accepted media cleanup. AI errors can be corrected/disabled while product selection and WebRTC remain operational.

Only English source, English passthrough and Simplified Chinese translation are implemented. Russian, Chinese source ASR and partial transcripts are deferred. Translation is literal machine translation of recognized speech, not cultural adaptation or verified product facts. It may make errors; original recognized text remains available in Studio and can be explicitly requested by viewer preference protocol.

## Audio ownership and processing

`SpeechAudio` consumes `state.local.getAudioTracks()[0]` from the accepted MediaSession. It never calls getUserMedia, clones, stops or changes Studio's track. Its AudioContext/source/worklet/silent output nodes are adapter-owned and disconnected/closed on disable, mute, transport failure and unmount. Studio remains sole owner of track.enabled and track.stop. The viewer never captures input.

AudioWorklet downmixes channels, resamples the input clock to mono 16 kHz and posts 3200-sample (200 ms) PCM16 blocks. Source context sample times map to the seller's monotonic session clock using performance.now/currentTime, with a wall-clock origin for observed display-latency measurements. These are block/utterance capture boundaries, not word alignment or timestamps fabricated at inference completion. Input hardware latency/clock skew on other machines is not calibrated; the reported latency experiment uses one host clock.

The browser allows one in-flight packet plus one pending packet, a 64 KiB socket buffer threshold and a two-second ACK deadline. Excess backpressure visibly stops the speech adapter rather than growing a queue or silently gluing incomplete phrases. Original WebRTC continues. The server accepts 20–500 ms packets and checks sample rate, encoding, exact PCM byte count, session/generation binding, contiguous sequence, monotonic timestamps and stable clock origin.

## Segmentation

A configurable RMS activity gate avoids inference on long quiet sections. Defaults: normalized RMS threshold **0.012**, **600 ms** silence hangover, minimum **400 ms** voiced activity, maximum **6000 ms** segment duration. One 200 ms pre-roll packet protects onset. Forced maximum-duration cuts retain 200 ms context for the next segment; overlap can repeat a boundary word and is not claimed to provide perfect word alignment. After activation/mute/gaps, a quiet onset is required so a cut initial sentence is not presented as complete speech.

Configuration: `BC_SPEECH_THRESHOLD` (0–0.3 exclusive zero), `BC_SPEECH_SILENCE_MS` (200–1500), `BC_SPEECH_MAXIMUM_MS` (2000–8000). These are bounded settings. The prototype's RMS gate distinguishes activity/quiet, not speech from every tonal/noisy background; noise/accents and forced boundaries need venue evaluation. It is not represented as a learned semantic VAD. No partial transcript is fabricated while waiting for silence. Transcript capture_end_ms is the last voiced block's end; the following silence decision time is therefore included in capture-end→subtitle latency.

## Typed transport and authorization

Audio uses dedicated `/api/speech/audio`, never `/api/live/signaling` JSON frames. All original signaling events remain accepted. New validated signaling controls are `speech.control` (seller only), `speech.preference` (viewer only), and server `speech` events.

On registration, the seller alone receives a random scoped speech capability in its private registered response. It is absent from snapshots, viewer responses, join links and URL query strings. Audio first sends a bounded SpeechBind JSON frame: session_id, peer_id, capability, generation. The server checks the live registry's actual seller identity and constant-time capability equality, readiness, enabled/unmuted generation and absence of another binding. A role/session ID alone is insufficient; viewer uploads, guessed capabilities, ended sessions, duplicate bindings and stale generations are rejected. This is local stream authorization, not production authentication.

Each binary audio frame is `uint32 little-endian JSON-header-byte-length` + AudioMetadata UTF-8 JSON + PCM16LE bytes. Header ≤1024 bytes; entire frame ≤18000 bytes. AudioMetadata contains session_id, generation, sequence, capture_start_ms, capture_end_ms, capture_origin_unix_ms, sample_rate=16000, encoding=pcm_s16le. Existing WebSocket transport cap remains 131072 bytes, with the smaller audio endpoint bound applied separately. Origin checks use the same allowlist as accepted signaling. Initial binding and receive-idle timeout are ten seconds. ACK reports the accepted sequence.

Canonical Pydantic contracts add TranscriptSegment, TranslationSegment, SpeechStatus and SpeechEvent. Source and translation segments retain session/generation/sequence/capture boundaries, final=true, completion timestamps, provider and processing durations. Events distinguish status, transcript, subtitle and clear. Viewer subtitle events carry preference revision; frontend rejects mismatched languages, revisions, older generations and out-of-order sequences. React renders text safely, with bounded single-current-transcript/subtitle state and a 12-second expiry. No HTML is accepted as subtitle markup.

## Inference, routing and cancellation

One dedicated executor thread owns model initialization and all native recognition/translation calls, outside FastAPI's event loop. One global queue holds at most four finalized segments; at most one outstanding segment per session. Segment duration and decoding lengths are bounded. Overload reports degraded and drops a finalized segment explicitly. No Redis, microservice or distributed inference infrastructure.

Each finalized segment is recognized once, retaining the model's actual text. Unique current target languages are translated once each, shared among same-language viewers; English is passthrough. Recent translations are bounded to 32 `(segment_id, language)` entries per session and cleared on invalidation. A new/language-changed viewer gets current readiness and waits for the next segment, not stale-language history. Product IDs still reference the canonical catalog; recognized speech is not written into it.

Numerical tokens and explicit dollar currency must survive Chinese translation, otherwise an explicit translation error is emitted and the original retained. Mentioned canonical English name/brand/manufacturer values are conservatively checked for preservation. These checks cannot certify arbitrary factual meaning; false rejections or mistranslations remain possible. There is no marketing rewrite or invented fallback text. A failed target translation leaves other languages and original media operational.

Mute/disable/audio disconnect/end increments a session generation, resets segmentation, closes the binding, clears caches and removes queued audio. Active native CTranslate2 work cannot be forcibly interrupted safely; an already-running bounded call may finish, but identity/generation/enabled checks suppress all late results. Language revisions are checked again at delivery and in the viewer, preventing stale-language races. Session termination removes all session-specific state. Raw PCM exists only in bounded memory; it is not recorded or retained to disk. Global models stay loaded until application shutdown.

## Tests and observed limitations

```sh
# All protocol tests; deterministic mock providers explicitly labeled in tests:
uv run --project backend pytest backend/tests -q
# Genuine offline recognition/translation using local weights and generated test speech:
uv run --project backend --extra speech python scripts/generate_test_speech.py
HF_HUB_OFFLINE=1 SPEECH_INFERENCE=1 uv run --project backend --extra speech pytest backend/tests -q
# Complete browser regression plus genuine two-viewer inference:
cd frontend
SPEECH_REAL=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test
# Separate actual provider-unavailable case, intentionally nonexistent model path:
SPEECH_REAL=1 SPEECH_FAILURE=1 HF_HUB_OFFLINE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test --grep 'unavailable real provider'
```

Fixture generation requires installed macOS `say`/Samantha and ffmpeg. Some desktop execution contexts require permission to use the system speech service; an empty WAV is rejected explicitly. This is automated-test input only. The 440 Hz media sine-wave fixture is never used as recognition acceptance evidence. Actual model tests and fake-provider protocol tests are reported separately in [TASK-004 report](task004-implementation-report.md). Physical microphone acceptance remains pending due to the prior macOS permission denial; this task does not change OS privacy settings or claim organizer approval.

## TASK-006/008 separation

The original Whisper/Marian speech provider, microphone ownership, adapter and subtitle-generation checks remain unchanged. New review analysis, Copilot interpretation and English↔Chinese **text chat** use a separate bounded MLX Qwen commerce worker. Chat translation is not a change to spoken-stream translation and does not imply Chinese-source ASR or Russian speech support. [Commerce guide](commerce-intelligence.md) documents its actual selection/quality observations and [combined report](task006-008-implementation-report.md) records concurrent media/speech tests.
