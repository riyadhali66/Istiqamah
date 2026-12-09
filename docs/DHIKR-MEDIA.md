# Dhikr counter video backgrounds

Since 2.7.1 all four detailed scenes use bundled clips in `media/dhikr/`, made with Higgsfield (seedance 2.5, 9:16, 5 s) from text prompts. They are re-encoded with the command below at 540×960 (`-crf 30`). The counter reads each clip into memory and plays it from a `blob:` URL, so seeking behaves the same online, offline and in the Android app.

The four detailed scenes (Rizq, Sleep, Morning, Forgiveness) are drawn on a canvas by default. Each can use a video instead. The counter scrubs the video by progress: count / target becomes a time in the video, so the clip should tell the whole story from start to end.

## Adding a clip

1. **Make the clip.** Portrait 9:16 (for example 1080×1920), 5–10 seconds, no sound, no text and no people's faces.
   - Keep the important parts in the top 55%: the counter card covers the bottom.
   - The first frame is the start of the story, for example a desert at night. The last frame is the end, for example a golden sunrise over an oasis.
2. **Encode it with every frame as a key frame,** so seeking is smooth on phones:
   ```sh
   ffmpeg -i in.mp4 -an -vf "scale=540:960:force_original_aspect_ratio=increase,crop=540:960,fps=24" -c:v libx264 -profile:v main -preset slow -crf 30 -g 1 -keyint_min 1 -sc_threshold 0 -pix_fmt yuv420p -movflags +faststart media/dhikr/rizq.mp4
   ```
   WebM (VP9) also works.
3. **Point to it** in `js/dhikr-model.js`: `MEDIA.rizq = "media/dhikr/rizq.mp4"`. Only paths under `media/dhikr/` are accepted.
4. **Register it:**
   - Add the file to `SHELL` in `sw.js` so it works offline.
   - Add its hash to `ASSET-SHA256.txt`.
   - Record its source and licence in `SOURCE-NOTICES.md`. AI-generated clips must say which tool made them and under which terms.

If a video fails to load, the counter falls back to the drawn scene.
