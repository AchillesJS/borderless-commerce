import type { JourneyScene } from '../features/virtual-journey/manifest';

// Owns only Canvas video. The caller retains ownership of every capture track.
export class JourneyCompositor {
  readonly canvas = document.createElement('canvas');
  readonly stream: MediaStream;
  private video = document.createElement('video');
  private timer: ReturnType<typeof setInterval>;
  private image: HTMLImageElement | null = null;
  private loading: HTMLImageElement | null = null;
  private scene: JourneyScene | null = null;
  private pip = false;
  private revision = 0;
  private disposed = false;
  constructor(private source: MediaStream) {
    this.canvas.width = 1280; this.canvas.height = 720;
    this.video.muted = true; this.video.playsInline = true;
    this.video.srcObject = new MediaStream(source.getVideoTracks());
    void this.video.play().catch(() => {});
    if (!this.canvas.getContext('2d') || !this.canvas.captureStream) throw Error('Canvas captureStream unavailable');
    this.paint();
    this.stream = this.canvas.captureStream(20);
    this.timer = setInterval(() => this.paint(), 50);
  }
  async select(scene: JourneyScene | null, pip = false) {
    const revision = ++this.revision;
    this.loading?.removeAttribute('src'); this.loading = null;
    if (!scene) { this.scene = null; this.image = null; this.pip = false; this.paint(); return; }
    if (this.scene === scene && this.image) { this.pip = pip; this.paint(); return; }
    // Clear old content immediately, including while a different product's asset loads.
    this.scene = null; this.image = null; this.paint();
    const image = new Image();
    this.loading = image;
    image.src = scene.media;
    try { await image.decode(); } finally { if (this.loading === image) this.loading = null; }
    if (this.disposed || revision !== this.revision) return;
    if (image.naturalWidth > 8192 || image.naturalHeight > 8192) throw Error('Scene image exceeds 8192px');
    this.image = image; this.scene = scene; this.pip = pip; this.paint();
  }
  private paint() {
    if (this.disposed) return;
    const ctx = this.canvas.getContext('2d')!;
    ctx.fillStyle = '#101820'; ctx.fillRect(0, 0, 1280, 720);
    if (this.image && this.scene) {
      ctx.drawImage(this.image, 0, 0, 1280, 720);
      ctx.fillStyle = '#000c'; ctx.fillRect(0, 610, 1280, 110);
      ctx.fillStyle = 'white'; ctx.font = '24px sans-serif';
      ctx.fillText((this.scene.synthetic ? 'SYNTHETIC TEST SCENE · ' : '') + (this.scene.titles.en || Object.values(this.scene.titles)[0]), 20, 645, 1240);
      ctx.font = '18px sans-serif'; ctx.fillText(this.scene.attribution, 20, 680, 1240);
    }
    const camera = !this.scene || this.pip;
    if (camera && this.source.getVideoTracks()[0]?.enabled && this.video.readyState >= 2) {
      if (this.scene) ctx.drawImage(this.video, 940, 20, 320, 180);
      else ctx.drawImage(this.video, 0, 0, 1280, 720);
    }
  }
  dispose() {
    this.disposed = true; ++this.revision; clearInterval(this.timer);
    this.stream.getTracks().forEach(t => t.stop());
    this.video.pause(); this.video.srcObject = null;
    this.loading?.removeAttribute('src'); this.loading = null;
    this.image = null; this.scene = null;
    this.canvas.width = this.canvas.height = 0;
  }
}
