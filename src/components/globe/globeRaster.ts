import * as THREE from 'three';

/**
 * Data rasters (biome ids, soil classes and profiles) read without stalling the main thread.
 * The PNG is decoded off-thread (img.decode + createImageBitmap); a lookup copies just the one
 * pixel it needs through a 1 x 1 canvas instead of pulling every pixel with getImageData, and the
 * GPU texture is made straight from the image. Values are raw: no colour management.
 */
export interface RasterSampler {
  width: number;
  height: number;
  image: HTMLImageElement;
  /** RGBA of the pixel at column x, row y (row 0 = north). */
  read(x: number, y: number): [number, number, number, number];
  /** RGBA under a latitude and longitude, for an equirectangular raster. */
  at(lat: number, lon: number): [number, number, number, number];
}

let probe: CanvasRenderingContext2D | null = null;
function probeContext(): CanvasRenderingContext2D {
  if (!probe) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2d context');
    ctx.imageSmoothingEnabled = false;
    probe = ctx;
  }
  return probe;
}

export async function loadRaster(url: string): Promise<RasterSampler> {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  // Two decodes, both off the main thread: the image for the GPU, and a bitmap made from the
  // file bytes (not from the image, which would copy on the main thread) for exact reads
  const bytes = fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.blob();
  });
  const [, bitmap] = await Promise.all([
    image.decode(),
    bytes.then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
  ]);
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const read = (x: number, y: number): [number, number, number, number] => {
    const ctx = probeContext();
    ctx.clearRect(0, 0, 1, 1);
    ctx.drawImage(bitmap, Math.min(width - 1, Math.max(0, x)), Math.min(height - 1, Math.max(0, y)), 1, 1, 0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  };
  return {
    width,
    height,
    image,
    read,
    at: (lat, lon) => read(Math.floor(((lon + 180) / 360) * width), Math.floor(((90 - lat) / 180) * height)),
  };
}

/** An id raster as a texture: nearest-neighbour, raw values, north at v = 1, wrapping east-west. */
export function rasterTexture(r: RasterSampler): THREE.Texture {
  const t = new THREE.Texture(r.image);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.premultiplyAlpha = false;
  t.needsUpdate = true;
  return t;
}
