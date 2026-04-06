# n8n Node Änderungen für Remotion

## WORKFLOW: 3.1 Chunk Gen

### Was ersetzen?
Ersetze in BEIDEN Render-Bereichen (blau + rot) alles ab dem Punkt
wo bisher FFmpeg aufgerufen wird — also ab "Prepare Render Data"
bis (exklusive) "Set Worker Status Processing → Ready".

Ersetze durch ZWEI neue Nodes:

---

### NODE A: "Build Remotion Manifest" (Code-Node, JavaScript)

```javascript
// Sammelt alle Clips + Metadaten für Remotion
// Verbinde diesen Node mit den Outputs von:
//   - Loop Over Items1 (für Video-Clips aus img2vid)
//   - Merge3 (für alle Clips zusammen)

const items = $input.all();

// Voiceover URL aus dem Workflow-Kontext holen
const voiceoverUrl = $('Upload to Project').first().json.url
  || $('Upload to Project').first().json.Location
  || '';

// Captions SRT
const captionsSrt = $('Get Captions').first().json.text || '';

// Duration
const durationSeconds = parseFloat($('Request Voiceover Duration').first().json.duration || 0);

// Chunk-Nummer
const chunkNumber = parseInt($input.first().json.chunk_number || 1);

// Clips zusammenbauen
// Jeder Item hat: url, duration_seconds, is_video (true/false)
const clips = items
  .filter(item => item.json.url || item.json.Location)
  .map((item, i) => ({
    url: item.json.url || item.json.Location || '',
    durationSeconds: parseFloat(item.json.clip_duration_seconds || item.json.duration_seconds || 5),
    isVideo: item.json.is_video === true || item.json.is_video === 'true',
  }))
  .filter(clip => clip.url && clip.durationSeconds > 0);

// Fallback: wenn keine Clips, benutze Dummy
if (clips.length === 0) {
  return [{ json: { error: 'No clips found' } }];
}

const manifest = {
  chunkNumber,
  voiceoverUrl,
  durationSeconds,
  captionsSrt,
  clips,
};

return [{ json: manifest }];
```

---

### NODE B: "Upload Manifest to MinIO" (S3-Node oder HTTP Request)

**Option 1 — S3-Node (einfacher):**
- Resource: `Object`
- Operation: `Upload`
- Bucket: `{{ $('Set Chunk Data').first().json.storage_bucket }}` (oder dein Bucket-Name)
- Key: `{{ $('Set Chunk Data').first().json.channel_videos_path }}/chunks/chunk-{{ $json.chunkNumber }}-manifest.json`
- File Content: `{{ JSON.stringify($json) }}`
- Content Type: `application/json`

**Option 2 — direkt im Code-Node speichern und als JSON zurückgeben:**
Dann brauchst du keinen separaten Upload — einfach das `manifest` JSON direkt
als Output durchreichen und in `3. Video Gen` einsammeln.

---

### Verbindung danach:
`Upload Manifest to MinIO` → `Set Worker Status Processing → Ready`
(bleibt wie bisher)

---

## WORKFLOW: 3. Video Gen

### Was ersetzen?
Ersetze `Build NCA-Toolkit Payload` + `Render Final Video` + `Download Final Video`
durch ZWEI neue Nodes:

---

### NODE C: "Collect Chunk Manifests" (Code-Node, JavaScript)

Verbinde alle Chunk-Outputs hier rein (nach dem Wait-Loop):

```javascript
// Sammelt alle Chunk-Manifeste und sortiert nach chunkNumber
const allItems = $input.all();

const chunks = allItems
  .map(item => {
    // Je nachdem ob Manifest als JSON oder als MinIO-URL zurückkommt
    if (item.json.chunkNumber !== undefined) {
      return item.json; // direktes Manifest-JSON
    }
    return null;
  })
  .filter(Boolean)
  .sort((a, b) => a.chunkNumber - b.chunkNumber);

// Projekt-Infos
const projectName = $('When Executed by Another Workflow').first().json.project_name
  || 'video-' + Date.now();
const channelPath = $('When Executed by Another Workflow').first().json.channel_videos_path
  || 'videos';

return [{
  json: {
    projectName,
    outputKey: `${channelPath}/${projectName}/final.mp4`,
    chunks,
  }
}];
```

---

### NODE D: "Render mit Remotion" (HTTP Request-Node)

- **Method:** `POST`
- **URL:** `http://DEIN-VPS-IP:3500/render`
- **Authentication:** None (oder Basic Auth falls du absichern willst)
- **Body Content Type:** `JSON`
- **Body:**
```json
{
  "projectName": "{{ $json.projectName }}",
  "outputKey": "{{ $json.outputKey }}",
  "chunks": {{ $json.chunks }}
}
```
- **Timeout:** 3600000 (60 Minuten — Remotion braucht Zeit)

**Response:** `{ "url": "http://minio.../final.mp4", "durationSeconds": 612 }`

---

### NODE E: "Change Status Processing → Done" (bleibt wie bisher)

Nutze die URL aus dem Remotion-Response:
- `{{ $json.url }}` → als finale Video-URL in NocoDB speichern

---

## Reihenfolge der Änderungen

1. Öffne `3.1 Chunk Gen`
2. Lösche: `Prepare Render Data`, `Code in JavaScript`, `fix`, `Render Chunk1`, `Download Final Video`, `Upload Final Chunk to Project1` (rote Sektion)
3. Lösche: `Prepare Render Data1`, `Generate Render Payload1`, `Fix`, `Render Chunk`, `Download Final Video1`, `Upload Final Chunk to Project` (blaue Sektion)
4. Füge "Build Remotion Manifest" hinzu (verbinde es mit Merge3 / Loop Over Items1)
5. Verbinde → "Set Worker Status Processing → Ready"

6. Öffne `3. Video Gen`
7. Lösche: `Build NCA-Toolkit Payload`, `Render Final Video`, `Download Final Video`
8. Füge "Collect Chunk Manifests" hinzu (nimmt alle Chunk-Outputs)
9. Füge "Render mit Remotion" HTTP Request hinzu
10. Verbinde → "Change Status Processing → Done"
